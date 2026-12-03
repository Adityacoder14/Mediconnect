import { model, Schema } from 'mongoose'
import type { Patient as PatientType } from '../shared/types.js'
import { makeSchema, sub } from './base.js'

const contactSchema = new Schema({ name: String, phone: String, relation: String }, sub)

const schema = makeSchema<Omit<PatientType, 'user'>>('p_', {
  userId: { type: String, ref: 'User', required: true, unique: true },
  code: { type: String, required: true, unique: true },
  gender: { type: String, enum: ['male', 'female', 'other'], default: 'other' },
  dob: { type: String, default: '' },
  bloodGroup: { type: String, default: '' },
  address: { type: String, default: '' },
  emergencyContact: { type: contactSchema, default: () => ({ name: '', phone: '', relation: '' }) },
  allergies: { type: [String], default: [] },
  chronicConditions: { type: [String], default: [] },
  heightCm: Number,
  createdAt: { type: String, default: () => new Date().toISOString() },
})

export const Patient = model('Patient', schema)
