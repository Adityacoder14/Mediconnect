import { model } from 'mongoose'
import type { AuditLog as AuditLogType } from '../shared/types.js'
import { makeSchema } from './base.js'

const schema = makeSchema<AuditLogType>('log_', {
  userId: String,
  userName: String,
  role: String,
  action: String,
  entity: String,
  entityId: String,
  details: String,
  createdAt: { type: String, default: () => new Date().toISOString(), index: true },
})

export const AuditLog = model('AuditLog', schema)
