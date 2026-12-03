import { model } from 'mongoose'
import type { MedicineIntake as MedicineIntakeType } from '../shared/types.js'
import { makeSchema } from './base.js'

/** One ticked dose in the patient's medicine schedule */
const schema = makeSchema<MedicineIntakeType>('mi_', {
  patientId: { type: String, required: true, index: true },
  prescriptionId: { type: String, required: true },
  medicine: { type: String, required: true },
  date: { type: String, required: true },
  slot: { type: String, enum: ['morning', 'afternoon', 'night'], required: true },
  takenAt: String,
})

export const MedicineIntake = model('MedicineIntake', schema)
