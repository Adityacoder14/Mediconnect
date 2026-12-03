/**
 * The mock database: every "collection" (like a MongoDB collection) lives in
 * one JSON object saved in the browser's localStorage.
 */
import { addDays, differenceInCalendarDays, format, parseISO } from 'date-fns'
import type {
  Appointment,
  AppNotification,
  AuditLog,
  ClinicSettings,
  Consultation,
  Department,
  Doctor,
  Invoice,
  LabOrder,
  LabTest,
  MedicineIntake,
  Patient,
  Prescription,
  SymptomCheckResult,
  User,
  Vitals,
} from '@/types'
import { createSeed } from './seed'

export interface StoredUser extends User {
  passwordHash: string
}

export interface Db {
  version: number
  /** The calendar day the data is relative to. Used to keep demo data fresh. */
  anchorDate: string
  users: StoredUser[]
  departments: Department[]
  doctors: Doctor[]
  patients: Patient[]
  appointments: Appointment[]
  consultations: Consultation[]
  vitals: Vitals[]
  prescriptions: Prescription[]
  labTests: LabTest[]
  labOrders: LabOrder[]
  invoices: Invoice[]
  notifications: AppNotification[]
  auditLogs: AuditLog[]
  symptomChecks: SymptomCheckResult[]
  medicineIntakes: MedicineIntake[]
  settings: ClinicSettings
  counters: Record<string, number>
}

export const DB_KEY = 'mediconnect_db'
export const DB_VERSION = 4

let cache: Db | null = null

// When another tab saves the database, forget our cached copy so we re-read it.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === DB_KEY) cache = null
  })
}

export function loadDb(): Db {
  if (cache) {
    if (shiftToToday(cache)) persist(cache)
    return cache
  }
  let db: Db | null = null
  const raw = localStorage.getItem(DB_KEY)
  if (raw) {
    try {
      db = JSON.parse(raw) as Db
      if (db.version !== DB_VERSION) db = null
    } catch {
      db = null
    }
  }
  if (!db) {
    db = createSeed(DB_VERSION)
    persist(db)
  } else if (shiftToToday(db)) {
    persist(db)
  }
  cache = db
  return db
}

export function saveDb(db: Db): void {
  cache = db
  persist(db)
}

/** Throw away unsaved changes (used when a request fails half-way). */
export function invalidateCache(): void {
  cache = null
}

export function resetDb(): void {
  const db = createSeed(DB_VERSION)
  cache = db
  persist(db)
}

function persist(db: Db): void {
  try {
    localStorage.setItem(DB_KEY, JSON.stringify(db))
  } catch {
    throw new Error('Browser storage is full. Ask the admin to reset the demo data in Settings.')
  }
}

// ---------------------------------------------------------------------------
// Keep demo data fresh: if the data was created on an earlier day, move every
// date forward by the same number of days. That way "today" always has a queue.
// ---------------------------------------------------------------------------
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/
const DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/
const NEVER_SHIFT = new Set(['dob'])

function shiftValue(value: unknown, days: number, key?: string): unknown {
  if (typeof value === 'string') {
    if (key && NEVER_SHIFT.has(key)) return value
    if (DATE_ONLY.test(value)) return format(addDays(parseISO(value), days), 'yyyy-MM-dd')
    if (DATE_TIME.test(value)) return addDays(new Date(value), days).toISOString()
    return value
  }
  if (Array.isArray(value)) return value.map((v) => shiftValue(v, days, key))
  if (value && typeof value === 'object') {
    const obj = value as Record<string, unknown>
    for (const k of Object.keys(obj)) obj[k] = shiftValue(obj[k], days, k)
    return obj
  }
  return value
}

function shiftToToday(db: Db): boolean {
  const today = format(new Date(), 'yyyy-MM-dd')
  if (db.anchorDate === today) return false
  const days = differenceInCalendarDays(parseISO(today), parseISO(db.anchorDate))
  if (days > 0) {
    const skip = new Set(['version', 'anchorDate', 'settings', 'counters'])
    const record = db as unknown as Record<string, unknown>
    for (const key of Object.keys(record)) {
      if (!skip.has(key)) record[key] = shiftValue(record[key], days)
    }
  }
  db.anchorDate = today
  return true
}
