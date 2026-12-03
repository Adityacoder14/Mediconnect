/**
 * Shared helpers for the mock route handlers: "populate" joins
 * (like Mongoose .populate()), lookups, codes, notifications and audit logs.
 */
import { format, parseISO } from 'date-fns'
import type {
  Appointment,
  AppNotification,
  Consultation,
  Doctor,
  Invoice,
  LabOrder,
  NotificationType,
  Patient,
  Prescription,
  Role,
  SlotsResponse,
  User,
} from '@/types'
import { uid } from '@/utils/id'
import type { Db, StoredUser } from './db'
import { ApiError, type Ctx } from './router'

export function publicUser(u: StoredUser): User {
  const copy: Partial<StoredUser> = { ...u }
  delete copy.passwordHash
  return copy as User
}

export function findUser(db: Db, id: string): StoredUser | undefined {
  return db.users.find((u) => u.id === id)
}

export function popDoctor(db: Db, d: Doctor): Doctor {
  const u = findUser(db, d.userId)
  return { ...d, user: u ? publicUser(u) : undefined, department: db.departments.find((x) => x.id === d.departmentId) }
}

export function popPatient(db: Db, p: Patient): Patient {
  const u = findUser(db, p.userId)
  return { ...p, user: u ? publicUser(u) : undefined }
}

export function popAppointment(db: Db, a: Appointment): Appointment {
  const patient = db.patients.find((p) => p.id === a.patientId)
  const doctor = db.doctors.find((d) => d.id === a.doctorId)
  return { ...a, patient: patient && popPatient(db, patient), doctor: doctor && popDoctor(db, doctor) }
}

export function popPrescription(db: Db, rx: Prescription): Prescription {
  const patient = db.patients.find((p) => p.id === rx.patientId)
  const doctor = db.doctors.find((d) => d.id === rx.doctorId)
  return { ...rx, patient: patient && popPatient(db, patient), doctor: doctor && popDoctor(db, doctor) }
}

export function popLabOrder(db: Db, o: LabOrder): LabOrder {
  const patient = db.patients.find((p) => p.id === o.patientId)
  const doctor = o.doctorId ? db.doctors.find((d) => d.id === o.doctorId) : undefined
  const tech = o.technicianId ? findUser(db, o.technicianId) : undefined
  return {
    ...o,
    patient: patient && popPatient(db, patient),
    doctor: doctor && popDoctor(db, doctor),
    test: db.labTests.find((t) => t.id === o.testId),
    technician: tech ? publicUser(tech) : undefined,
  }
}

export function popInvoice(db: Db, inv: Invoice): Invoice {
  const patient = db.patients.find((p) => p.id === inv.patientId)
  return { ...inv, patient: patient && popPatient(db, patient) }
}

export function popConsultation(db: Db, c: Consultation): Consultation {
  const doctor = db.doctors.find((d) => d.id === c.doctorId)
  return { ...c, doctor: doctor && popDoctor(db, doctor) }
}

export function findOr404<T extends { id: string }>(list: T[], id: string, what: string): T {
  const item = list.find((x) => x.id === id)
  if (!item) throw new ApiError(404, `${what} not found.`)
  return item
}

/** The patient profile of the logged-in patient */
export function myPatient(ctx: Ctx): Patient {
  const user = ctx.me()
  const p = ctx.db.patients.find((x) => x.userId === user.id)
  if (!p) throw new ApiError(404, 'Patient profile not found.')
  return p
}

/** The doctor profile of the logged-in doctor */
export function myDoctor(ctx: Ctx): Doctor {
  const user = ctx.me()
  const d = ctx.db.doctors.find((x) => x.userId === user.id)
  if (!d) throw new ApiError(404, 'Doctor profile not found.')
  return d
}

export function nextCode(db: Db, key: 'APT' | 'RX' | 'LAB' | 'INV' | 'PAT'): string {
  const n = (db.counters[key] ?? 0) + 1
  db.counters[key] = n
  if (key === 'INV') return `INV-${new Date().getFullYear()}-${n}`
  if (key === 'PAT') return `MC-P-${String(n).padStart(4, '0')}`
  return `${key}-${n}`
}

export function notify(ctx: Ctx, userId: string, type: NotificationType, title: string, message: string, link?: string): void {
  const n: AppNotification = { id: uid('n_'), userId, type, title, message, link, read: false, createdAt: new Date().toISOString() }
  ctx.db.notifications.push(n)
  ctx.emit('notification:new', n)
}

export function notifyRole(ctx: Ctx, role: Role, type: NotificationType, title: string, message: string, link?: string): void {
  for (const u of ctx.db.users.filter((x) => x.role === role && x.isActive)) notify(ctx, u.id, type, title, message, link)
}

export function audit(ctx: Ctx, action: string, entity: string, details: string, entityId?: string): void {
  const u = ctx.user
  ctx.db.auditLogs.push({
    id: uid('log_'),
    userId: u?.id ?? 'system',
    userName: u?.name ?? 'System',
    role: u?.role ?? 'system',
    action,
    entity,
    entityId,
    details,
    createdAt: new Date().toISOString(),
  })
  if (ctx.db.auditLogs.length > 600) ctx.db.auditLogs.splice(0, ctx.db.auditLogs.length - 600)
}

export function nameOf(db: Db, userId?: string): string {
  return (userId && findUser(db, userId)?.name) || 'Unknown'
}

export function patientName(db: Db, patientId: string): string {
  const p = db.patients.find((x) => x.id === patientId)
  return p ? nameOf(db, p.userId) : 'Patient'
}

export function doctorName(db: Db, doctorId: string): string {
  const d = db.doctors.find((x) => x.id === doctorId)
  return d ? nameOf(db, d.userId) : 'Doctor'
}

export function todayStr(): string {
  return format(new Date(), 'yyyy-MM-dd')
}

export function nowTime(): string {
  return format(new Date(), 'HH:mm')
}

export function toMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number)
  return h * 60 + m
}

export function fromMinutes(total: number): string {
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

/** All bookable times for a doctor on a date, from their weekly schedule */
export function generateSlots(doctor: Doctor, date: string): string[] {
  const day = parseISO(date).getDay()
  const avail = doctor.availability.find((a) => a.day === day)
  if (!avail || !avail.enabled) return []
  const out: string[] = []
  for (const s of avail.sessions) {
    for (let t = toMinutes(s.start); t + doctor.slotMinutes <= toMinutes(s.end); t += doctor.slotMinutes) out.push(fromMinutes(t))
  }
  return out
}

export function getSlots(db: Db, doctor: Doctor, date: string, ignoreAppointmentId?: string): SlotsResponse {
  const onLeave = doctor.leaves.includes(date)
  if (onLeave) return { date, onLeave, slots: [] }
  const booked = new Set(
    db.appointments
      .filter((a) => a.doctorId === doctor.id && a.date === date && a.status !== 'cancelled' && a.id !== ignoreAppointmentId)
      .map((a) => a.time),
  )
  const isToday = date === todayStr()
  const now = toMinutes(nowTime())
  return {
    date,
    onLeave,
    slots: generateSlots(doctor, date).map((time) => ({
      time,
      available: !booked.has(time) && !(isToday && toMinutes(time) <= now) && date >= todayStr(),
    })),
  }
}

export function assertSlotFree(db: Db, doctor: Doctor, date: string, time: string, ignoreAppointmentId?: string): void {
  if (date < todayStr()) throw new ApiError(400, 'You cannot book a date in the past.')
  const { slots, onLeave } = getSlots(db, doctor, date, ignoreAppointmentId)
  if (onLeave) throw new ApiError(409, 'The doctor is on leave that day. Please choose another date.')
  const slot = slots.find((s) => s.time === time)
  if (!slot) throw new ApiError(400, 'The doctor is not available at that time.')
  if (!slot.available) throw new ApiError(409, 'That slot was just taken. Please pick another time.')
}

export function requireFields(body: Record<string, unknown>, fields: string[]): void {
  const missing = fields.filter((f) => body[f] === undefined || body[f] === null || String(body[f]).trim() === '')
  if (missing.length) throw new ApiError(400, `Please fill in: ${missing.join(', ')}.`)
}

export function isStaff(role?: Role): boolean {
  return role === 'doctor' || role === 'receptionist' || role === 'admin' || role === 'lab'
}
