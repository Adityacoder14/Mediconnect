import type { FileRef, Invoice, InvoiceItem, LabOrder, LabResult, LabTest, PaymentMethod } from '@/types'
import { uid } from '@/utils/id'
import { computeFlag, refRangeText } from '@/utils/lab'
import {
  audit,
  findOr404,
  myDoctor,
  myPatient,
  nextCode,
  notify,
  notifyRole,
  patientName,
  popInvoice,
  popLabOrder,
  requireFields,
} from '../helpers'
import { api, ApiError, type Ctx } from '../router'

function scopeLabOrders(ctx: Ctx, list: LabOrder[]): LabOrder[] {
  const user = ctx.me()
  if (user.role === 'patient') return list.filter((o) => o.patientId === myPatient(ctx).id)
  if (user.role === 'doctor') {
    const me = myDoctor(ctx)
    return ctx.query.patientId ? list : list.filter((o) => o.doctorId === me.id)
  }
  return list
}

function scopeInvoices(ctx: Ctx, list: Invoice[]): Invoice[] {
  const user = ctx.me()
  if (user.role === 'patient') return list.filter((i) => i.patientId === myPatient(ctx).id)
  return list
}

function computeInvoice(items: InvoiceItem[], discount: number, taxPercent: number) {
  const clean = items
    .filter((i) => i.description?.trim())
    .map((i) => ({ ...i, description: i.description.trim(), quantity: Math.max(1, Number(i.quantity) || 1), unitPrice: Math.max(0, Number(i.unitPrice) || 0) }))
  if (!clean.length) throw new ApiError(400, 'Add at least one bill item.')
  const subtotal = clean.reduce((s, i) => s + i.quantity * i.unitPrice, 0)
  const disc = Math.min(subtotal, Math.max(0, Number(discount) || 0))
  const tax = Math.round(((subtotal - disc) * (Number(taxPercent) || 0)) / 100)
  return { items: clean, subtotal, discount: disc, tax, total: subtotal - disc + tax }
}

export function registerLabBillingRoutes(): void {
  // ---------------- Test catalogue ----------------
  api.get('/lab/tests', (ctx) => ctx.db.labTests, { public: true })

  api.post('/lab/tests', (ctx) => {
    const body = ctx.body as Partial<LabTest>
    requireFields(body as Record<string, unknown>, ['code', 'name', 'category', 'price'])
    if (ctx.db.labTests.some((t) => t.code.toLowerCase() === body.code!.toLowerCase())) throw new ApiError(409, 'A test with this code already exists.')
    const test: LabTest = {
      id: uid('t_'),
      code: body.code!.trim().toUpperCase(),
      name: body.name!.trim(),
      category: body.category!.trim(),
      price: Number(body.price),
      sampleType: body.sampleType ?? 'Blood',
      turnaroundHours: Number(body.turnaroundHours ?? 24),
      parameters: (body.parameters ?? []).filter((p) => p.name?.trim()),
      isActive: true,
    }
    if (!test.parameters.length) throw new ApiError(400, 'Add at least one parameter.')
    ctx.db.labTests.push(test)
    audit(ctx, 'Added lab test', 'Lab test', test.name, test.id)
    return test
  }, { roles: ['admin', 'lab'] })

  api.patch('/lab/tests/:id', (ctx) => {
    const test = findOr404(ctx.db.labTests, ctx.params.id, 'Lab test')
    const body = ctx.body as Partial<LabTest>
    if (body.name !== undefined) test.name = body.name
    if (body.category !== undefined) test.category = body.category
    if (body.price !== undefined) test.price = Number(body.price)
    if (body.sampleType !== undefined) test.sampleType = body.sampleType
    if (body.turnaroundHours !== undefined) test.turnaroundHours = Number(body.turnaroundHours)
    if (body.parameters) test.parameters = body.parameters.filter((p) => p.name?.trim())
    if (body.isActive !== undefined) test.isActive = body.isActive
    audit(ctx, 'Updated lab test', 'Lab test', test.name, test.id)
    return test
  }, { roles: ['admin', 'lab'] })

  // ---------------- Lab orders ----------------
  api.get('/lab/orders', (ctx) => {
    const { status, patientId, q, date } = ctx.query
    let list = scopeLabOrders(ctx, ctx.db.labOrders)
    if (patientId) list = list.filter((o) => o.patientId === patientId)
    if (status) {
      const s = status.split(',')
      list = list.filter((o) => s.includes(o.status))
    }
    if (date) list = list.filter((o) => o.orderedAt.slice(0, 10) === date || o.completedAt?.slice(0, 10) === date)
    let populated = list.map((o) => popLabOrder(ctx.db, o))
    if (q) {
      const s = q.toLowerCase()
      populated = populated.filter((o) => o.code.toLowerCase().includes(s) || o.test?.name.toLowerCase().includes(s) || o.patient?.user?.name.toLowerCase().includes(s) || o.patient?.code.toLowerCase().includes(s))
    }
    return populated.sort((a, b) => {
      if (a.priority !== b.priority && a.status !== 'completed' && b.status !== 'completed') return a.priority === 'urgent' ? -1 : 1
      return b.orderedAt.localeCompare(a.orderedAt)
    })
  })

  api.get('/lab/orders/:id', (ctx) => {
    const order = findOr404(ctx.db.labOrders, ctx.params.id, 'Lab order')
    if (!scopeLabOrders(ctx, [order]).length) throw new ApiError(403, 'You cannot view this lab order.')
    return popLabOrder(ctx.db, order)
  })

  api.post('/lab/orders', (ctx) => {
    const user = ctx.me()
    const body = ctx.body as { patientId: string; testIds: string[]; priority?: LabOrder['priority']; notes?: string }
    requireFields(body, ['patientId'])
    if (!body.testIds?.length) throw new ApiError(400, 'Choose at least one test.')
    const patient = findOr404(ctx.db.patients, body.patientId, 'Patient')
    const doctorId = user.role === 'doctor' ? myDoctor(ctx).id : undefined
    const now = new Date().toISOString()
    const orders: LabOrder[] = body.testIds.map((testId) => {
      const test = findOr404(ctx.db.labTests, testId, 'Lab test')
      return { id: uid('lo_'), code: nextCode(ctx.db, 'LAB'), patientId: patient.id, doctorId, testId: test.id, status: 'ordered', priority: body.priority ?? 'routine', notes: body.notes?.trim() ?? '', orderedAt: now }
    })
    ctx.db.labOrders.push(...orders)

    const items: InvoiceItem[] = orders.map((o) => {
      const t = ctx.db.labTests.find((x) => x.id === o.testId)!
      return { description: t.name, category: 'lab', quantity: 1, unitPrice: t.price }
    })
    const calc = computeInvoice(items, 0, ctx.db.settings.taxPercent)
    const invoice: Invoice = { id: uid('inv_'), code: nextCode(ctx.db, 'INV'), patientId: patient.id, ...calc, taxPercent: ctx.db.settings.taxPercent, status: 'unpaid', createdAt: now, createdBy: user.id }
    ctx.db.invoices.push(invoice)

    const names = orders.map((o) => ctx.db.labTests.find((t) => t.id === o.testId)?.name).join(', ')
    notifyRole(ctx, 'lab', 'lab', body.priority === 'urgent' ? 'Urgent tests ordered' : 'New tests ordered', `${names} for ${patientName(ctx.db, patient.id)}.`, '/lab/orders')
    notify(ctx, patient.userId, 'lab', 'Lab tests booked', `${names}. Bill ${invoice.code}: ₹${invoice.total.toLocaleString('en-IN')}.`, '/patient/lab-reports')
    audit(ctx, 'Ordered lab tests', 'Lab order', `${names} for ${patientName(ctx.db, patient.id)}`, orders[0].id)
    ctx.emit('lab:changed', {})
    ctx.emit('invoices:changed', {})
    return { orders: orders.map((o) => popLabOrder(ctx.db, o)), invoice: popInvoice(ctx.db, invoice) }
  }, { roles: ['doctor', 'receptionist', 'admin'] })

  api.patch('/lab/orders/:id/status', (ctx) => {
    const order = findOr404(ctx.db.labOrders, ctx.params.id, 'Lab order')
    const { status } = ctx.body as { status: LabOrder['status'] }
    const now = new Date().toISOString()
    const flow: Record<string, LabOrder['status'][]> = { ordered: ['sample_collected', 'cancelled'], sample_collected: ['processing', 'cancelled'], processing: ['cancelled'] }
    if (!flow[order.status]?.includes(status)) throw new ApiError(400, `Cannot move a test from "${order.status}" to "${status}".`)
    order.status = status
    if (status === 'sample_collected') order.sampleCollectedAt = now
    if (status === 'processing') order.processingAt = now
    order.technicianId = ctx.me().id
    const test = ctx.db.labTests.find((t) => t.id === order.testId)
    if (status === 'sample_collected') {
      notify(ctx, ctx.db.patients.find((p) => p.id === order.patientId)!.userId, 'lab', 'Sample collected', `Your sample for ${test?.name} was collected. Results in about ${test?.turnaroundHours} hours.`, '/patient/lab-reports')
    }
    audit(ctx, status === 'cancelled' ? 'Cancelled lab order' : 'Updated lab order', 'Lab order', `${order.code}: ${status.replace('_', ' ')}`, order.id)
    ctx.emit('lab:changed', { orderId: order.id })
    return popLabOrder(ctx.db, order)
  }, { roles: ['lab', 'admin'] })

  api.patch('/lab/orders/:id/results', (ctx) => {
    const order = findOr404(ctx.db.labOrders, ctx.params.id, 'Lab order')
    if (order.status === 'cancelled') throw new ApiError(400, 'This order was cancelled.')
    const test = findOr404(ctx.db.labTests, order.testId, 'Lab test')
    const body = ctx.body as { results: { parameter: string; value: string; flag?: LabResult['flag'] }[]; remarks?: string; reportFile?: FileRef }
    const results: LabResult[] = test.parameters.map((p) => {
      const entered = body.results?.find((r) => r.parameter === p.name)
      const value = String(entered?.value ?? '').trim()
      if (!value) throw new ApiError(400, `Enter a value for ${p.name}.`)
      return { parameter: p.name, value, unit: p.unit, refRange: refRangeText(p), flag: entered?.flag ?? computeFlag(p, value) }
    })
    const now = new Date().toISOString()
    order.results = results
    order.remarks = body.remarks?.trim() || (results.some((r) => r.flag !== 'normal') ? 'Values outside the reference range are flagged.' : 'All values within reference range.')
    if (body.reportFile) order.reportFile = body.reportFile
    order.status = 'completed'
    order.sampleCollectedAt = order.sampleCollectedAt ?? now
    order.processingAt = order.processingAt ?? now
    order.completedAt = now
    order.technicianId = ctx.me().id

    const abnormal = results.filter((r) => r.flag !== 'normal').length
    const pUserId = ctx.db.patients.find((p) => p.id === order.patientId)!.userId
    notify(ctx, pUserId, 'lab', 'Lab report ready', `Your ${test.name} report is ready.${abnormal ? ` ${abnormal} value(s) outside the normal range.` : ' All values are normal.'}`, '/patient/lab-reports')
    if (order.doctorId) {
      const dUser = ctx.db.doctors.find((d) => d.id === order.doctorId)?.userId
      if (dUser) notify(ctx, dUser, 'lab', 'Lab results ready', `${test.name} for ${patientName(ctx.db, order.patientId)}${abnormal ? `: ${abnormal} abnormal value(s)` : ': normal'}.`, '/doctor/lab-results')
    }
    audit(ctx, 'Uploaded lab results', 'Lab order', `${order.code}: ${test.name} for ${patientName(ctx.db, order.patientId)}`, order.id)
    ctx.emit('lab:changed', { orderId: order.id })
    ctx.emit('records:changed', { patientId: order.patientId })
    return popLabOrder(ctx.db, order)
  }, { roles: ['lab', 'admin'] })

  // ---------------- Invoices ----------------
  api.get('/invoices', (ctx) => {
    const { status, patientId, q, from, to } = ctx.query
    let list = scopeInvoices(ctx, ctx.db.invoices)
    if (status) list = list.filter((i) => status.split(',').includes(i.status))
    if (patientId) list = list.filter((i) => i.patientId === patientId)
    if (from) list = list.filter((i) => i.createdAt.slice(0, 10) >= from)
    if (to) list = list.filter((i) => i.createdAt.slice(0, 10) <= to)
    let populated = list.map((i) => popInvoice(ctx.db, i))
    if (q) {
      const s = q.toLowerCase()
      populated = populated.filter((i) => i.code.toLowerCase().includes(s) || i.patient?.user?.name.toLowerCase().includes(s) || i.patient?.code.toLowerCase().includes(s))
    }
    return populated.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  }, { roles: ['patient', 'receptionist', 'admin'] })

  api.get('/invoices/:id', (ctx) => {
    const inv = findOr404(ctx.db.invoices, ctx.params.id, 'Invoice')
    if (!scopeInvoices(ctx, [inv]).length) throw new ApiError(403, 'You cannot view this invoice.')
    return popInvoice(ctx.db, inv)
  }, { roles: ['patient', 'receptionist', 'admin'] })

  api.post('/invoices', (ctx) => {
    const body = ctx.body as { patientId: string; appointmentId?: string; items: InvoiceItem[]; discount?: number; taxPercent?: number }
    requireFields(body, ['patientId'])
    const patient = findOr404(ctx.db.patients, body.patientId, 'Patient')
    const taxPercent = Number(body.taxPercent ?? ctx.db.settings.taxPercent)
    const calc = computeInvoice(body.items ?? [], body.discount ?? 0, taxPercent)
    const inv: Invoice = { id: uid('inv_'), code: nextCode(ctx.db, 'INV'), patientId: patient.id, appointmentId: body.appointmentId, ...calc, taxPercent, status: 'unpaid', createdAt: new Date().toISOString(), createdBy: ctx.me().id }
    ctx.db.invoices.push(inv)
    notify(ctx, patient.userId, 'billing', 'New bill', `Invoice ${inv.code} for ₹${inv.total.toLocaleString('en-IN')}.`, '/patient/bills')
    audit(ctx, 'Created invoice', 'Invoice', `${inv.code}: ₹${inv.total} for ${patientName(ctx.db, patient.id)}`, inv.id)
    ctx.emit('invoices:changed', {})
    return popInvoice(ctx.db, inv)
  }, { roles: ['receptionist', 'admin'] })

  api.post('/invoices/:id/pay', (ctx) => {
    const user = ctx.me()
    const inv = findOr404(ctx.db.invoices, ctx.params.id, 'Invoice')
    if (!scopeInvoices(ctx, [inv]).length) throw new ApiError(403, 'You cannot pay this invoice.')
    if (inv.status !== 'unpaid') throw new ApiError(400, `This invoice is already ${inv.status}.`)
    const method = ctx.body.method as PaymentMethod
    if (!['cash', 'card', 'upi', 'online'].includes(method)) throw new ApiError(400, 'Choose a payment method.')
    if (user.role === 'patient' && method === 'cash') throw new ApiError(400, 'Cash is paid at the counter. Choose UPI, card or net banking.')
    inv.status = 'paid'
    inv.paymentMethod = method
    inv.paidAt = new Date().toISOString()
    inv.transactionRef = method === 'cash' ? undefined : String(ctx.body.transactionRef || `TXN${Date.now().toString().slice(-9)}`)
    const pUserId = ctx.db.patients.find((p) => p.id === inv.patientId)!.userId
    notify(ctx, pUserId, 'billing', 'Payment received', `₹${inv.total.toLocaleString('en-IN')} received for ${inv.code}. Thank you.`, '/patient/bills')
    if (user.role === 'patient') notifyRole(ctx, 'receptionist', 'billing', 'Online payment received', `${patientName(ctx.db, inv.patientId)} paid ${inv.code} (₹${inv.total.toLocaleString('en-IN')}).`, '/reception/billing')
    audit(ctx, 'Recorded payment', 'Invoice', `${inv.code}: ₹${inv.total} by ${method.toUpperCase()}`, inv.id)
    ctx.emit('invoices:changed', {})
    return popInvoice(ctx.db, inv)
  }, { roles: ['patient', 'receptionist', 'admin'] })

  api.patch('/invoices/:id/cancel', (ctx) => {
    const inv = findOr404(ctx.db.invoices, ctx.params.id, 'Invoice')
    if (inv.status !== 'unpaid') throw new ApiError(400, 'Only unpaid invoices can be cancelled.')
    inv.status = 'cancelled'
    audit(ctx, 'Cancelled invoice', 'Invoice', `${inv.code}: ${ctx.body.reason || 'No reason given'}`, inv.id)
    ctx.emit('invoices:changed', {})
    return popInvoice(ctx.db, inv)
  }, { roles: ['receptionist', 'admin'] })

}
