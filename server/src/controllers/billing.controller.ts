/**
 * Billing: invoices, payments and cancellations.
 */
import type { Request, Response } from 'express'
import { me } from '../middleware/auth.js'
import { Invoice, Patient, Settings, out, outAll } from '../models/index.js'
import { audit, nextCode, notify, notifyRole } from '../services/activity.js'
import { myPatient, one, patientInfo, popInvoices } from '../services/populate.js'
import { emitAll } from '../socket/index.js'
import type { Invoice as InvoiceT, InvoiceItem, PaymentMethod } from '../shared/types.js'
import { ApiError, requireFields } from '../utils/ApiError.js'
import { rupees } from '../utils/format.js'

const q = (req: Request, key: string) => (typeof req.query[key] === 'string' ? (req.query[key] as string) : '')

/** Cleans the items and works out subtotal, discount, tax and total */
export function computeInvoice(items: InvoiceItem[], discount: number, taxPercent: number) {
  const clean = items
    .filter((i) => i.description?.trim())
    .map((i) => ({
      description: i.description.trim(),
      category: i.category ?? 'other',
      quantity: Math.max(1, Number(i.quantity) || 1),
      unitPrice: Math.max(0, Number(i.unitPrice) || 0),
    }))
  if (!clean.length) throw new ApiError(400, 'Add at least one bill item.')
  const subtotal = clean.reduce((s, i) => s + i.quantity * i.unitPrice, 0)
  const disc = Math.min(subtotal, Math.max(0, Number(discount) || 0))
  const tax = Math.round(((subtotal - disc) * (Number(taxPercent) || 0)) / 100)
  return { items: clean, subtotal, discount: disc, tax, total: subtotal - disc + tax }
}

export async function createInvoiceDoc(data: { patientId: string; appointmentId?: string; items: InvoiceItem[]; discount: number; taxPercent: number; createdBy: string }) {
  const calc = computeInvoice(data.items, data.discount, data.taxPercent)
  const doc = await Invoice.create({
    code: await nextCode('INV'),
    patientId: data.patientId,
    appointmentId: data.appointmentId,
    ...calc,
    taxPercent: data.taxPercent,
    status: 'unpaid',
    createdBy: data.createdBy,
  })
  return out<InvoiceT>(doc)
}

async function scopeFilter(req: Request): Promise<Record<string, unknown>> {
  return me(req).role === 'patient' ? { patientId: (await myPatient(req)).id } : {}
}

export async function listInvoices(req: Request, res: Response) {
  const filter = await scopeFilter(req)
  if (q(req, 'status')) filter.status = { $in: q(req, 'status').split(',') }
  if (q(req, 'patientId') && me(req).role !== 'patient') filter.patientId = q(req, 'patientId')
  const created: Record<string, string> = {}
  if (q(req, 'from')) created.$gte = q(req, 'from')
  if (q(req, 'to')) created.$lte = `${q(req, "to")}~` // "~" sorts after any time part, so the whole "to" day is included
  if (Object.keys(created).length) filter.createdAt = created

  let list = await popInvoices(outAll<InvoiceT>(await Invoice.find(filter).sort({ createdAt: -1 }).lean()))
  const s = q(req, 'q').toLowerCase()
  if (s) list = list.filter((i) => i.code.toLowerCase().includes(s) || i.patient?.user?.name.toLowerCase().includes(s) || i.patient?.code.toLowerCase().includes(s))
  res.json(list)
}

export async function getInvoice(req: Request, res: Response) {
  const inv = await Invoice.findOne({ _id: req.params.id, ...(await scopeFilter(req)) }).lean()
  if (!inv) throw new ApiError(404, 'Invoice not found.')
  res.json(await one(popInvoices, out<InvoiceT>(inv)))
}

export async function createInvoice(req: Request, res: Response) {
  const body = req.body as { patientId: string; appointmentId?: string; items: InvoiceItem[]; discount?: number; taxPercent?: number }
  requireFields(body, ['patientId'])
  const patient = await Patient.findById(body.patientId).lean()
  if (!patient) throw new ApiError(404, 'Patient not found.')
  const settings = await Settings.findById('clinic').lean()
  const inv = await createInvoiceDoc({
    patientId: patient._id,
    appointmentId: body.appointmentId,
    items: body.items ?? [],
    discount: body.discount ?? 0,
    taxPercent: Number(body.taxPercent ?? settings?.taxPercent ?? 0),
    createdBy: me(req).id,
  })
  const p = await patientInfo(patient._id)
  await Promise.all([
    notify(patient.userId, 'billing', 'New bill', `Invoice ${inv.code} for ${rupees(inv.total)}.`, '/patient/bills'),
    audit(req, 'Created invoice', 'Invoice', `${inv.code}: ₹${inv.total} for ${p.name}`, inv.id),
  ])
  emitAll('invoices:changed', {})
  res.status(201).json(await one(popInvoices, inv))
}

export async function payInvoice(req: Request, res: Response) {
  const user = me(req)
  const inv = await Invoice.findOne({ _id: req.params.id, ...(await scopeFilter(req)) })
  if (!inv) throw new ApiError(404, 'Invoice not found.')
  if (inv.status !== 'unpaid') throw new ApiError(400, `This invoice is already ${inv.status}.`)
  const method = req.body.method as PaymentMethod
  if (!['cash', 'card', 'upi', 'online'].includes(method)) throw new ApiError(400, 'Choose a payment method.')
  if (user.role === 'patient' && method === 'cash') throw new ApiError(400, 'Cash is paid at the counter. Choose UPI, card or net banking.')

  // Atomic update: if two people press "Pay" together, only one succeeds
  const updated = await Invoice.findOneAndUpdate(
    { _id: inv._id, status: 'unpaid' },
    {
      $set: {
        status: 'paid',
        paymentMethod: method,
        paidAt: new Date().toISOString(),
        ...(method === 'cash' ? {} : { transactionRef: String(req.body.transactionRef || `TXN${Date.now().toString().slice(-9)}`) }),
      },
    },
    { returnDocument: 'after' },
  )
  if (!updated) throw new ApiError(409, 'This invoice was just paid.')

  const p = await patientInfo(updated.patientId)
  await notify(p.userId, 'billing', 'Payment received', `${rupees(updated.total)} received for ${updated.code}. Thank you.`, '/patient/bills')
  if (user.role === 'patient') {
    await notifyRole('receptionist', 'billing', 'Online payment received', `${p.name} paid ${updated.code} (${rupees(updated.total)}).`, '/reception/billing')
  }
  await audit(req, 'Recorded payment', 'Invoice', `${updated.code}: ₹${updated.total} by ${method.toUpperCase()}`, updated._id)
  emitAll('invoices:changed', {})
  res.status(201).json(await one(popInvoices, out<InvoiceT>(updated)))
}

export async function cancelInvoice(req: Request, res: Response) {
  const inv = await Invoice.findById(req.params.id)
  if (!inv) throw new ApiError(404, 'Invoice not found.')
  if (inv.status !== 'unpaid') throw new ApiError(400, 'Only unpaid invoices can be cancelled.')
  inv.status = 'cancelled'
  await inv.save()
  await audit(req, 'Cancelled invoice', 'Invoice', `${inv.code}: ${req.body.reason || 'No reason given'}`, inv._id)
  emitAll('invoices:changed', {})
  res.json(await one(popInvoices, out<InvoiceT>(inv)))
}
