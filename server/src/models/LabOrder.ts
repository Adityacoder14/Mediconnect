import { model, Schema } from 'mongoose'
import type { LabOrder as LabOrderType } from '../shared/types.js'
import { makeSchema, sub } from './base.js'

const resultSchema = new Schema({ parameter: String, value: String, unit: String, refRange: String, flag: String }, sub)
const fileSchema = new Schema({ url: String, name: String, type: { type: String }, size: Number }, sub)

const schema = makeSchema<Omit<LabOrderType, 'patient' | 'doctor' | 'test' | 'technician'>>('lo_', {
  code: { type: String, required: true, unique: true },
  patientId: { type: String, ref: 'Patient', required: true, index: true },
  doctorId: { type: String, ref: 'Doctor', index: true },
  appointmentId: String,
  testId: { type: String, ref: 'LabTest', required: true },
  status: {
    type: String,
    enum: ['ordered', 'sample_collected', 'processing', 'completed', 'cancelled'],
    default: 'ordered',
    index: true,
  },
  priority: { type: String, enum: ['routine', 'urgent'], default: 'routine' },
  notes: { type: String, default: '' },
  orderedAt: { type: String, default: () => new Date().toISOString() },
  sampleCollectedAt: String,
  processingAt: String,
  completedAt: String,
  results: { type: [resultSchema], default: undefined },
  remarks: String,
  reportFile: fileSchema,
  technicianId: String,
})

export const LabOrder = model('LabOrder', schema)
