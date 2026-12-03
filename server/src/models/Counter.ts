import { model, Schema } from 'mongoose'

/**
 * Running numbers for human-friendly codes (APT-1001, RX-5001, INV-2026-7001, MC-P-0001).
 * $inc is atomic in MongoDB, so two requests never get the same number.
 */
const schema = new Schema({ _id: String, seq: { type: Number, default: 0 } }, { versionKey: false })

export const Counter = model('Counter', schema)
