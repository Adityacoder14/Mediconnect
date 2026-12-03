import { model } from 'mongoose'
import type { AppNotification } from '../shared/types.js'
import { makeSchema } from './base.js'

const schema = makeSchema<AppNotification>('n_', {
  userId: { type: String, ref: 'User', required: true, index: true },
  type: { type: String, enum: ['appointment', 'prescription', 'lab', 'billing', 'queue', 'system'], default: 'system' },
  title: { type: String, required: true },
  message: { type: String, default: '' },
  link: String,
  read: { type: Boolean, default: false },
  createdAt: { type: String, default: () => new Date().toISOString() },
})

export const Notification = model('Notification', schema)
