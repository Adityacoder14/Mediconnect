import { model, Schema } from 'mongoose'

/** Clinic profile and billing settings. A single document with _id "clinic". */
const schema = new Schema(
  {
    _id: { type: String, default: 'clinic' },
    clinicName: { type: String, default: 'MediConnect Clinic' },
    tagline: { type: String, default: '' },
    address: { type: String, default: '' },
    phone: { type: String, default: '' },
    email: { type: String, default: '' },
    gstin: { type: String, default: '' },
    taxPercent: { type: Number, default: 0 },
    defaultSlotMinutes: { type: Number, default: 20 },
    currency: { type: String, default: 'INR' },
  },
  { versionKey: false },
)

export const Settings = model('Settings', schema, 'settings')
