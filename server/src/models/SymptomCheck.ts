import { model, Schema } from 'mongoose'
import type { SymptomCheckResult } from '../shared/types.js'
import { makeSchema } from './base.js'

/** Saved results of the AI symptom checker (patients can see their history) */
const schema = makeSchema<SymptomCheckResult>('sc_', {
  createdAt: { type: String, default: () => new Date().toISOString() },
  patientId: { type: String, index: true },
  input: Schema.Types.Mixed,
  detectedSymptoms: [String],
  conditions: Schema.Types.Mixed,
  riskLevel: String,
  riskScore: Number,
  redFlags: [String],
  recommendedSpecialist: String,
  recommendedDepartmentId: String,
  advice: [String],
  disclaimer: String,
  engine: String,
})

export const SymptomCheck = model('SymptomCheck', schema)
