/**
 * Writes the demo data into MongoDB (used by `npm run seed` and by the admin's "Reset demo data" button).
 * It deletes every MediConnect collection first, then inserts fresh documents.
 */
import bcrypt from 'bcryptjs'
import type { Model } from 'mongoose'
import {
  Appointment,
  AuditLog,
  Consultation,
  Counter,
  Department,
  Doctor,
  Invoice,
  LabOrder,
  LabTest,
  MedicineIntake,
  Notification,
  Patient,
  Prescription,
  Settings,
  SymptomCheck,
  User,
  Vitals,
} from '../models/index.js'
import { slotKeyOf } from '../services/slots.js'
import { createSeed } from './seed.js'

export const DEMO_PASSWORD = 'Demo@123'

/** { id: "a_1", ... } -> { _id: "a_1", ... } */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const toDocs = (list: any[]) => list.map(({ id, ...rest }) => ({ _id: id, ...rest }))

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const ALL_MODELS = [
  User, Department, Doctor, Patient, Appointment, Consultation, Vitals, Prescription, LabTest, LabOrder,
  Invoice, Notification, AuditLog, SymptomCheck, MedicineIntake, Settings, Counter,
] as unknown as Model<any>[]

export async function loadDemoData(log: (msg: string) => void = () => {}): Promise<Record<string, number>> {
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10)
  const db = createSeed(passwordHash)

  log('Clearing old data...')
  await Promise.all(ALL_MODELS.map((m) => m.deleteMany({})))
  // Make sure unique indexes (email, codes, slotKey) exist before inserting
  await Promise.all(ALL_MODELS.map((m) => m.syncIndexes()))

  const appointments = toDocs(db.appointments).map((a) => ({
    ...a,
    // Active bookings hold their slot, so MongoDB refuses a double booking
    ...(a.status !== 'cancelled' ? { slotKey: slotKeyOf(a.doctorId, a.date, a.time) } : {}),
  }))

  // lean inserts (no validation hooks) keep seeding fast on the free Atlas tier
  const opts = { ordered: false, lean: true } as const
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const steps: [string, any, unknown[]][] = [
    ['users', User, toDocs(db.users)],
    ['departments', Department, toDocs(db.departments)],
    ['doctors', Doctor, toDocs(db.doctors)],
    ['patients', Patient, toDocs(db.patients)],
    ['appointments', Appointment, appointments],
    ['consultations', Consultation, toDocs(db.consultations)],
    ['vitals', Vitals, toDocs(db.vitals)],
    ['prescriptions', Prescription, toDocs(db.prescriptions)],
    ['labTests', LabTest, toDocs(db.labTests)],
    ['labOrders', LabOrder, toDocs(db.labOrders)],
    ['invoices', Invoice, toDocs(db.invoices)],
    ['notifications', Notification, toDocs(db.notifications)],
    ['auditLogs', AuditLog, toDocs(db.auditLogs)],
    ['symptomChecks', SymptomCheck, toDocs(db.symptomChecks)],
    ['medicineIntakes', MedicineIntake, toDocs(db.medicineIntakes)],
  ]
  const counts: Record<string, number> = {}
  for (const [name, model, docs] of steps) {
    if (docs.length) await model.insertMany(docs, opts)
    counts[name] = docs.length
    log(`  ${name.padEnd(16)} ${docs.length}`)
  }
  await Settings.create({ _id: 'clinic', ...db.settings })
  await Counter.insertMany(Object.entries(db.counters).map(([key, seq]) => ({ _id: key, seq })))
  return counts
}
