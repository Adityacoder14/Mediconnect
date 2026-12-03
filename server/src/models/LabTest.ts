import { model, Schema } from 'mongoose'
import type { LabTest as LabTestType } from '../shared/types.js'
import { makeSchema, sub } from './base.js'

const parameterSchema = new Schema({ name: String, unit: String, refLow: Number, refHigh: Number, refText: String }, sub)

const schema = makeSchema<LabTestType>('t_', {
  code: { type: String, required: true, unique: true, uppercase: true },
  name: { type: String, required: true },
  category: { type: String, required: true },
  price: { type: Number, required: true, min: 0 },
  sampleType: { type: String, default: 'Blood' },
  turnaroundHours: { type: Number, default: 24 },
  parameters: { type: [parameterSchema], default: [] },
  isActive: { type: Boolean, default: true },
})

export const LabTest = model('LabTest', schema)
