import { model } from 'mongoose'
import type { Consultation as ConsultationType } from '../shared/types.js'
import { makeSchema } from './base.js'

const schema = makeSchema<Omit<ConsultationType, 'doctor'>>('c_', {
  appointmentId: { type: String, ref: 'Appointment', index: true },
  patientId: { type: String, ref: 'Patient', required: true, index: true },
  doctorId: { type: String, ref: 'Doctor', required: true },
  date: String,
  chiefComplaint: { type: String, default: '' },
  symptoms: { type: [String], default: [] },
  diagnosis: { type: String, required: true },
  notes: { type: String, default: '' },
  vitalsId: String,
  prescriptionId: String,
  labOrderIds: { type: [String], default: [] },
  followUpDate: String,
  createdAt: { type: String, default: () => new Date().toISOString() },
})

export const Consultation = model('Consultation', schema)
