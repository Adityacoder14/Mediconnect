import { model, Schema } from 'mongoose'
import type { Invoice as InvoiceType } from '../shared/types.js'
import { makeSchema, sub } from './base.js'

const itemSchema = new Schema(
  {
    description: String,
    category: { type: String, enum: ['consultation', 'lab', 'procedure', 'medicine', 'other'] },
    quantity: Number,
    unitPrice: Number,
  },
  sub,
)

const schema = makeSchema<Omit<InvoiceType, 'patient'>>('inv_', {
  code: { type: String, required: true, unique: true },
  patientId: { type: String, ref: 'Patient', required: true, index: true },
  appointmentId: String,
  items: { type: [itemSchema], default: [] },
  subtotal: Number,
  discount: { type: Number, default: 0 },
  taxPercent: { type: Number, default: 0 },
  tax: { type: Number, default: 0 },
  total: { type: Number, required: true },
  status: { type: String, enum: ['unpaid', 'paid', 'cancelled'], default: 'unpaid', index: true },
  paymentMethod: { type: String, enum: ['cash', 'card', 'upi', 'online'] },
  transactionRef: String,
  paidAt: String,
  createdAt: { type: String, default: () => new Date().toISOString() },
  createdBy: String,
})

export const Invoice = model('Invoice', schema)
