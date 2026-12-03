import { model, Schema } from 'mongoose'
import type { Prescription as PrescriptionType } from '../shared/types.js'
import { makeSchema, sub } from './base.js'

const medicineSchema = new Schema(
  { name: String, dosage: String, frequency: String, duration: String, instructions: String },
  sub,
)

const schema = makeSchema<Omit<PrescriptionType, 'patient' | 'doctor'>>('rx_', {
  code: { type: String, required: true, unique: true },
  patientId: { type: String, ref: 'Patient', required: true, index: true },
  doctorId: { type: String, ref: 'Doctor', required: true, index: true },
  appointmentId: String,
  diagnosis: { type: String, default: '' },
  medicines: { type: [medicineSchema], default: [] },
  advice: { type: String, default: '' },
  followUpDate: String,
  source: { type: String, enum: ['digital', 'ocr'], default: 'digital' },
  /** Cloudinary (or local /uploads) URL of the scanned paper prescription */
  originalImage: String,
  ocrConfidence: Number,
  createdAt: { type: String, default: () => new Date().toISOString() },
})

export const Prescription = model('Prescription', schema)
