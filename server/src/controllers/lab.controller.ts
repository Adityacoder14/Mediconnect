/**
 * Laboratory: test catalogue, test orders, sample tracking and result entry.
 */
import type { Request, Response } from 'express'
import { me } from '../middleware/auth.js'
import { LabOrder, LabTest, Patient, Settings, out, outAll } from '../models/index.js'
import { audit, nextCodes, notify, notifyRole } from '../services/activity.js'
import { doctorInfo, myDoctor, myPatient, one, patientInfo, popInvoices, popLabOrders } from '../services/populate.js'
import { emitAll } from '../socket/index.js'
import type { FileRef, Invoice as InvoiceT, InvoiceItem, LabOrder as LabOrderT, LabResult, LabTest as LabTestT } from '../shared/types.js'
import { ApiError, requireFields } from '../utils/ApiError.js'
import { rupees } from '../utils/format.js'
import { computeFlag, refRangeText } from '../utils/lab.js'
import { createInvoiceDoc } from './billing.controller.js'

const q = (req: Request, key: string) => (typeof req.query[key] === 'string' ? (req.query[key] as string) : '')

/** Which orders the logged-in user may see */
async function scopeFilter(req: Request): Promise<Record<string, unknown>> {
  const user = me(req)
  if (user.role === 'patient') return { patientId: (await myPatient(req)).id }
  if (user.role === 'doctor' && !q(req, 'patientId')) return { doctorId: (await myDoctor(req)).id }
  return {}
}

// =========================== Test catalogue ===========================

export async function listTests(_req: Request, res: Response) {
  res.json(outAll<LabTestT>(await LabTest.find().sort({ category: 1, name: 1 }).lean()))
}

export async function createTest(req: Request, res: Response) {
  const body = req.body as Partial<LabTestT>
  requireFields(body as Record<string, unknown>, ['code', 'name', 'category', 'price'])
  const parameters = (body.parameters ?? []).filter((p) => p.name?.trim())
  if (!parameters.length) throw new ApiError(400, 'Add at least one parameter.')
  if (await LabTest.exists({ code: body.code!.trim().toUpperCase() })) throw new ApiError(409, 'A test with this code already exists.')
  const test = await LabTest.create({
    code: body.code!.trim().toUpperCase(),
    name: body.name!.trim(),
    category: body.category!.trim(),
    price: Number(body.price),
    sampleType: body.sampleType ?? 'Blood',
    turnaroundHours: Number(body.turnaroundHours ?? 24),
    parameters,
    isActive: true,
  })
  await audit(req, 'Added lab test', 'Lab test', test.name, test._id)
  res.status(201).json(out<LabTestT>(test))
}

export async function updateTest(req: Request, res: Response) {
  const test = await LabTest.findById(req.params.id)
  if (!test) throw new ApiError(404, 'Lab test not found.')
  const body = req.body as Partial<LabTestT>
  if (body.name !== undefined) test.name = body.name
  if (body.category !== undefined) test.category = body.category
  if (body.price !== undefined) test.price = Number(body.price)
  if (body.sampleType !== undefined) test.sampleType = body.sampleType
  if (body.turnaroundHours !== undefined) test.turnaroundHours = Number(body.turnaroundHours)
  if (body.parameters) test.set('parameters', body.parameters.filter((p) => p.name?.trim()))
  if (body.isActive !== undefined) test.isActive = body.isActive
  await test.save()
  await audit(req, 'Updated lab test', 'Lab test', test.name, test._id)
  res.json(out<LabTestT>(test))
}

// =========================== Orders ===========================

export async function listOrders(req: Request, res: Response) {
  const filter = await scopeFilter(req)
  if (q(req, 'patientId') && me(req).role !== 'patient') filter.patientId = q(req, 'patientId')
  if (q(req, 'status')) filter.status = { $in: q(req, 'status').split(',') }
  const date = q(req, 'date')
  if (date) filter.$or = [{ orderedAt: { $regex: `^${date}` } }, { completedAt: { $regex: `^${date}` } }]

  let list = await popLabOrders(outAll<LabOrderT>(await LabOrder.find(filter).sort({ orderedAt: -1 }).lean()))
  const s = q(req, 'q').toLowerCase()
  if (s) {
    list = list.filter(
      (o) => o.code.toLowerCase().includes(s) || o.test?.name.toLowerCase().includes(s) || o.patient?.user?.name.toLowerCase().includes(s) || o.patient?.code.toLowerCase().includes(s),
    )
  }
  // Urgent pending tests first, then newest first
  list.sort((a, b) => {
    if (a.priority !== b.priority && a.status !== 'completed' && b.status !== 'completed') return a.priority === 'urgent' ? -1 : 1
    return b.orderedAt.localeCompare(a.orderedAt)
  })
  res.json(list)
}

export async function getOrder(req: Request, res: Response) {
  const order = await LabOrder.findOne({ _id: req.params.id, ...(await scopeFilter(req)) }).lean()
  if (!order) throw new ApiError(404, 'Lab order not found.')
  res.json(await one(popLabOrders, out<LabOrderT>(order)))
}

/** Doctor or reception orders tests; a bill for them is created at the same time */
export async function createOrders(req: Request, res: Response) {
  const user = me(req)
  const body = req.body as { patientId: string; testIds: string[]; priority?: LabOrderT['priority']; notes?: string }
  requireFields(body, ['patientId'])
  if (!body.testIds?.length) throw new ApiError(400, 'Choose at least one test.')
  const patient = await Patient.findById(body.patientId).lean()
  if (!patient) throw new ApiError(404, 'Patient not found.')
  const tests = outAll<LabTestT>(await LabTest.find({ _id: { $in: body.testIds } }).lean())
  if (tests.length !== new Set(body.testIds).size) throw new ApiError(404, 'Lab test not found.')
  const doctorId = user.role === 'doctor' ? (await myDoctor(req)).id : undefined
  const now = new Date().toISOString()

  const codes = await nextCodes('LAB', tests.length)
  const docs = await LabOrder.insertMany(
    tests.map((test, i) => ({
      code: codes[i],
      patientId: patient._id,
      doctorId,
      testId: test.id,
      status: 'ordered',
      priority: body.priority ?? 'routine',
      notes: body.notes?.trim() ?? '',
      orderedAt: now,
    })),
  )
  const orders = docs.map((d) => out<LabOrderT>(d))

  const settings = await Settings.findById('clinic').lean()
  const items: InvoiceItem[] = tests.map((t) => ({ description: t.name, category: 'lab', quantity: 1, unitPrice: t.price }))
  const invoice = await createInvoiceDoc({ patientId: patient._id, items, discount: 0, taxPercent: settings?.taxPercent ?? 0, createdBy: user.id })

  const p = await patientInfo(patient._id)
  const names = tests.map((t) => t.name).join(', ')
  await Promise.all([
    notifyRole('lab', 'lab', body.priority === 'urgent' ? 'Urgent tests ordered' : 'New tests ordered', `${names} for ${p.name}.`, '/lab/orders'),
    notify(patient.userId, 'lab', 'Lab tests booked', `${names}. Bill ${invoice.code}: ${rupees(invoice.total)}.`, '/patient/lab-reports'),
    audit(req, 'Ordered lab tests', 'Lab order', `${names} for ${p.name}`, orders[0].id),
  ])
  emitAll('lab:changed', {})
  emitAll('invoices:changed', {})
  res.status(201).json({ orders: await popLabOrders(orders), invoice: await one(popInvoices, invoice as InvoiceT) })
}

export async function updateOrderStatus(req: Request, res: Response) {
  const order = await LabOrder.findById(req.params.id)
  if (!order) throw new ApiError(404, 'Lab order not found.')
  const { status } = req.body as { status: LabOrderT['status'] }
  const flow: Record<string, LabOrderT['status'][]> = {
    ordered: ['sample_collected', 'cancelled'],
    sample_collected: ['processing', 'cancelled'],
    processing: ['cancelled'],
  }
  if (!flow[order.status]?.includes(status)) throw new ApiError(400, `Cannot move a test from "${order.status}" to "${status}".`)
  const now = new Date().toISOString()
  order.status = status
  if (status === 'sample_collected') order.sampleCollectedAt = now
  if (status === 'processing') order.processingAt = now
  order.technicianId = me(req).id
  await order.save()

  if (status === 'sample_collected') {
    const [test, p] = await Promise.all([LabTest.findById(order.testId).lean(), patientInfo(order.patientId)])
    await notify(p.userId, 'lab', 'Sample collected', `Your sample for ${test?.name} was collected. Results in about ${test?.turnaroundHours} hours.`, '/patient/lab-reports')
  }
  await audit(req, status === 'cancelled' ? 'Cancelled lab order' : 'Updated lab order', 'Lab order', `${order.code}: ${status.replace('_', ' ')}`, order._id)
  emitAll('lab:changed', { orderId: order._id })
  res.json(await one(popLabOrders, out<LabOrderT>(order)))
}

export async function saveResults(req: Request, res: Response) {
  const order = await LabOrder.findById(req.params.id)
  if (!order) throw new ApiError(404, 'Lab order not found.')
  if (order.status === 'cancelled') throw new ApiError(400, 'This order was cancelled.')
  const testDoc = await LabTest.findById(order.testId).lean()
  if (!testDoc) throw new ApiError(404, 'Lab test not found.')
  const test = out<LabTestT>(testDoc)
  const body = req.body as { results: { parameter: string; value: string; flag?: LabResult['flag'] }[]; remarks?: string; reportFile?: FileRef }

  const results: LabResult[] = test.parameters.map((p) => {
    const entered = body.results?.find((r) => r.parameter === p.name)
    const value = String(entered?.value ?? '').trim()
    if (!value) throw new ApiError(400, `Enter a value for ${p.name}.`)
    return { parameter: p.name, value, unit: p.unit, refRange: refRangeText(p), flag: entered?.flag ?? computeFlag(p, value) }
  })
  const now = new Date().toISOString()
  const abnormal = results.filter((r) => r.flag !== 'normal').length
  order.set('results', results)
  order.remarks = body.remarks?.trim() || (abnormal ? 'Values outside the reference range are flagged.' : 'All values within reference range.')
  if (body.reportFile?.url) order.set('reportFile', body.reportFile)
  order.status = 'completed'
  order.sampleCollectedAt = order.sampleCollectedAt ?? now
  order.processingAt = order.processingAt ?? now
  order.completedAt = now
  order.technicianId = me(req).id
  await order.save()

  const p = await patientInfo(order.patientId)
  await notify(p.userId, 'lab', 'Lab report ready', `Your ${test.name} report is ready.${abnormal ? ` ${abnormal} value(s) outside the normal range.` : ' All values are normal.'}`, '/patient/lab-reports')
  if (order.doctorId) {
    const d = await doctorInfo(order.doctorId)
    await notify(d.userId, 'lab', 'Lab results ready', `${test.name} for ${p.name}${abnormal ? `: ${abnormal} abnormal value(s)` : ': normal'}.`, '/doctor/lab-results')
  }
  await audit(req, 'Uploaded lab results', 'Lab order', `${order.code}: ${test.name} for ${p.name}`, order._id)
  emitAll('lab:changed', { orderId: order._id })
  emitAll('records:changed', { patientId: order.patientId })
  res.json(await one(popLabOrders, out<LabOrderT>(order)))
}
