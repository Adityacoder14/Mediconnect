import { model, Schema } from 'mongoose'
import type { Appointment as AppointmentType } from '../shared/types.js'
import { makeSchema, sub } from './base.js'

const ratingSchema = new Schema({ stars: Number, comment: String, createdAt: String }, sub)

export interface AppointmentFields extends Omit<AppointmentType, 'patient' | 'doctor'> {
  /**
   * "doctorId|date|time" while the booking holds the slot (removed when cancelled).
   * A unique index on it makes MongoDB itself refuse a double booking,
   * even if two people click "Book" at the same moment.
   */
  slotKey?: string
}

const schema = makeSchema<AppointmentFields>('a_', {
  code: { type: String, required: true, unique: true },
  patientId: { type: String, ref: 'Patient', required: true, index: true },
  doctorId: { type: String, ref: 'Doctor', required: true, index: true },
  date: { type: String, required: true, index: true },
  time: { type: String, required: true },
  type: { type: String, enum: ['in_person', 'video'], default: 'in_person' },
  status: {
    type: String,
    enum: ['confirmed', 'checked_in', 'in_consultation', 'completed', 'cancelled', 'no_show'],
    default: 'confirmed',
    index: true,
  },
  reason: { type: String, default: 'General consultation' },
  tokenNumber: Number,
  meetingLink: String,
  aiAssessment: { type: Schema.Types.Mixed },
  checkedInAt: String,
  startedAt: String,
  completedAt: String,
  cancelledAt: String,
  cancelReason: String,
  bookedBy: String,
  createdAt: { type: String, default: () => new Date().toISOString() },
  rating: ratingSchema,
  consultationId: String,
  prescriptionId: String,
  invoiceId: String,
  slotKey: { type: String, unique: true, sparse: true },
})

export const Appointment = model('Appointment', schema)
