import { model } from 'mongoose'
import type { Vitals as VitalsType } from '../shared/types.js'
import { makeSchema } from './base.js'

const schema = makeSchema<VitalsType>('v_', {
  patientId: { type: String, ref: 'Patient', required: true, index: true },
  recordedAt: { type: String, required: true },
  recordedBy: String,
  source: { type: String, enum: ['clinic', 'self'], default: 'clinic' },
  bpSystolic: Number,
  bpDiastolic: Number,
  pulse: Number,
  temperature: Number,
  spo2: Number,
  weightKg: Number,
  heightCm: Number,
  bloodSugar: Number,
  notes: String,
})

export const Vitals = model('Vitals', schema, 'vitals')
