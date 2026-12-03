/**
 * "Populate" = attach related documents, like a SQL join.
 * An appointment only stores patientId and doctorId; the screens also need the
 * patient's name and the doctor's department, so we load them in batches
 * (one query per collection, using $in) and attach them.
 */
import type { Request } from 'express'
import type { Model } from 'mongoose'
import { me } from '../middleware/auth.js'
import { Department, Doctor, LabTest, Patient, User } from '../models/index.js'
import type {
  Appointment,
  Consultation,
  Department as DepartmentT,
  Doctor as DoctorT,
  Invoice,
  LabOrder,
  LabTest as LabTestT,
  Patient as PatientT,
  Prescription,
  User as UserT,
} from '../shared/types.js'
import { ApiError } from '../utils/ApiError.js'

type Lean = { _id: string } & Record<string, unknown>

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function mapById<T>(model: unknown, ids: (string | undefined)[]): Promise<Map<string, T>> {
  const unique = [...new Set(ids.filter((x): x is string => Boolean(x)))]
  if (!unique.length) return new Map()
  const docs = (await (model as Model<any>).find({ _id: { $in: unique } }).lean()) as Lean[]
  return new Map(docs.map(({ _id, ...rest }) => [_id, { id: _id, ...rest } as T]))
}

export const usersById = (ids: (string | undefined)[]) => mapById<UserT>(User, ids)

export async function popDoctors(list: DoctorT[]): Promise<DoctorT[]> {
  const [users, depts] = await Promise.all([usersById(list.map((d) => d.userId)), mapById<DepartmentT>(Department, list.map((d) => d.departmentId))])
  return list.map((d) => ({ ...d, user: users.get(d.userId), department: depts.get(d.departmentId) }))
}

export async function popPatients(list: PatientT[]): Promise<PatientT[]> {
  const users = await usersById(list.map((p) => p.userId))
  return list.map((p) => ({ ...p, user: users.get(p.userId) }))
}

/** Loads populated patients and doctors by id */
async function people(patientIds: (string | undefined)[], doctorIds: (string | undefined)[]) {
  const [patientMap, doctorMap] = await Promise.all([mapById<PatientT>(Patient, patientIds), mapById<DoctorT>(Doctor, doctorIds)])
  const [patients, doctors] = await Promise.all([popPatients([...patientMap.values()]), popDoctors([...doctorMap.values()])])
  return { patients: new Map(patients.map((p) => [p.id, p])), doctors: new Map(doctors.map((d) => [d.id, d])) }
}

export async function popAppointments(list: Appointment[]): Promise<Appointment[]> {
  const { patients, doctors } = await people(list.map((a) => a.patientId), list.map((a) => a.doctorId))
  return list.map((a) => {
    // slotKey is an internal field used for the double-booking index
    const { slotKey: _slotKey, ...rest } = a as Appointment & { slotKey?: string }
    return { ...rest, patient: patients.get(a.patientId), doctor: doctors.get(a.doctorId) }
  })
}

export async function popPrescriptions(list: Prescription[]): Promise<Prescription[]> {
  const { patients, doctors } = await people(list.map((r) => r.patientId), list.map((r) => r.doctorId))
  return list.map((r) => ({ ...r, patient: patients.get(r.patientId), doctor: doctors.get(r.doctorId) }))
}

export async function popLabOrders(list: LabOrder[]): Promise<LabOrder[]> {
  const [{ patients, doctors }, tests, techs] = await Promise.all([
    people(list.map((o) => o.patientId), list.map((o) => o.doctorId)),
    mapById<LabTestT>(LabTest, list.map((o) => o.testId)),
    usersById(list.map((o) => o.technicianId)),
  ])
  return list.map((o) => ({
    ...o,
    patient: patients.get(o.patientId),
    doctor: o.doctorId ? doctors.get(o.doctorId) : undefined,
    test: tests.get(o.testId),
    technician: o.technicianId ? techs.get(o.technicianId) : undefined,
  }))
}

export async function popInvoices(list: Invoice[]): Promise<Invoice[]> {
  const { patients } = await people(list.map((i) => i.patientId), [])
  return list.map((i) => ({ ...i, patient: patients.get(i.patientId) }))
}

export async function popConsultations(list: Consultation[]): Promise<Consultation[]> {
  const { doctors } = await people([], list.map((c) => c.doctorId))
  return list.map((c) => ({ ...c, doctor: doctors.get(c.doctorId) }))
}

export const one = async <T>(fn: (list: T[]) => Promise<T[]>, item: T): Promise<T> => (await fn([item]))[0]

// ---------- the logged-in user's own profile ----------

/** The patient profile of the logged-in patient (cached for the request) */
export async function myPatient(req: Request): Promise<PatientT> {
  const cached = req.cache?.patient as PatientT | undefined
  if (cached) return cached
  const p = await Patient.findOne({ userId: me(req).id }).lean()
  if (!p) throw new ApiError(404, 'Patient profile not found.')
  const { _id, ...rest } = p
  const patient = { id: _id, ...rest } as PatientT
  if (req.cache) req.cache.patient = patient
  return patient
}

/** The doctor profile of the logged-in doctor (cached for the request) */
export async function myDoctor(req: Request): Promise<DoctorT> {
  const cached = req.cache?.doctor as DoctorT | undefined
  if (cached) return cached
  const d = await Doctor.findOne({ userId: me(req).id }).lean()
  if (!d) throw new ApiError(404, 'Doctor profile not found.')
  const { _id, ...rest } = d
  const doctor = { id: _id, ...rest } as DoctorT
  if (req.cache) req.cache.doctor = doctor
  return doctor
}

// ---------- names for notification messages ----------

export async function patientInfo(patientId: string): Promise<{ name: string; userId?: string }> {
  const p = await Patient.findById(patientId).select('userId').lean()
  if (!p) return { name: 'Patient' }
  const u = await User.findById(p.userId).select('name').lean()
  return { name: u?.name ?? 'Patient', userId: p.userId }
}

export async function doctorInfo(doctorId: string): Promise<{ name: string; userId?: string; room?: string; fee?: number }> {
  const d = await Doctor.findById(doctorId).select('userId room fee').lean()
  if (!d) return { name: 'Doctor' }
  const u = await User.findById(d.userId).select('name').lean()
  return { name: u?.name ?? 'Doctor', userId: d.userId, room: d.room, fee: d.fee }
}

export function isStaff(role?: string): boolean {
  return role === 'doctor' || role === 'receptionist' || role === 'admin' || role === 'lab'
}
