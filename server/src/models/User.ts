import { model } from 'mongoose'
import type { User as UserType } from '../shared/types.js'
import { makeSchema } from './base.js'

export interface UserFields extends UserType {
  /** bcrypt hash. Never sent to the browser (select: false). Empty for Google-only accounts. */
  passwordHash?: string
  /** Bumped when the password changes, so old reset links stop working */
  passwordVersion?: number
}

const schema = makeSchema<UserFields>('u_', {
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  phone: { type: String, default: '' },
  role: { type: String, required: true, enum: ['patient', 'doctor', 'receptionist', 'lab', 'admin'], index: true },
  avatar: String,
  isActive: { type: Boolean, default: true },
  provider: { type: String, enum: ['local', 'google'], default: 'local' },
  createdAt: { type: String, default: () => new Date().toISOString() },
  lastLoginAt: String,
  passwordHash: { type: String, select: false, default: '' },
  passwordVersion: { type: Number, default: 0 },
})

export const User = model('User', schema)
