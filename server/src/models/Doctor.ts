import { model, Schema } from 'mongoose'
import type { Doctor as DoctorType } from '../shared/types.js'
import { makeSchema, sub } from './base.js'

const sessionSchema = new Schema({ start: String, end: String }, sub)
const daySchema = new Schema({ day: Number, enabled: Boolean, sessions: [sessionSchema] }, sub)

const schema = makeSchema<Omit<DoctorType, 'user' | 'department'>>('d_', {
  userId: { type: String, ref: 'User', required: true, unique: true },
  departmentId: { type: String, ref: 'Department', required: true, index: true },
  specialization: { type: String, required: true },
  qualification: { type: String, default: 'MBBS' },
  registrationNo: { type: String, default: '' },
  experienceYears: { type: Number, default: 1 },
  fee: { type: Number, default: 500 },
  bio: { type: String, default: '' },
  languages: { type: [String], default: [] },
  rating: { type: Number, default: 0 },
  ratingCount: { type: Number, default: 0 },
  slotMinutes: { type: Number, default: 20 },
  availability: { type: [daySchema], default: [] },
  room: { type: String, default: '' },
  videoConsult: { type: Boolean, default: true },
  leaves: { type: [String], default: [] },
})

export const Doctor = model('Doctor', schema)
