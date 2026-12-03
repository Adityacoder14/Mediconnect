import { model } from 'mongoose'
import type { Department as DepartmentType } from '../shared/types.js'
import { makeSchema } from './base.js'

const schema = makeSchema<DepartmentType>('dep_', {
  name: { type: String, required: true, trim: true },
  description: { type: String, default: '' },
  icon: { type: String, default: 'Stethoscope' },
  specialistTitle: { type: String, required: true },
  isActive: { type: Boolean, default: true },
})

export const Department = model('Department', schema)
