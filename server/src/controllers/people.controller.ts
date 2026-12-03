/**
 * Users (admin), departments, doctors and patients.
 */
import { differenceInYears, parseISO } from 'date-fns'
import type { Request, Response } from 'express'
import { me } from '../middleware/auth.js'
import {
  Appointment,
  Consultation,
  Department,
  Doctor,
  LabOrder,
  Patient,
  Prescription,
  Settings,
  User,
  Vitals,
  out,
  outAll,
} from '../models/index.js'
import type { UserFields } from '../models/User.js'
import { audit, nextCode, notify } from '../services/activity.js'
import {
  myDoctor,
  myPatient,
  one,
  popAppointments,
  popConsultations,
  popDoctors,
  popLabOrders,
  popPatients,
  popPrescriptions,
} from '../services/populate.js'
import { getSlots } from '../services/slots.js'
import { averageRating } from '../services/stats.js'
import { emitAll } from '../socket/index.js'
import type {
  Appointment as AppointmentT,
  Consultation as ConsultationT,
  DayAvailability,
  Department as DepartmentT,
  Doctor as DoctorT,
  LabOrder as LabOrderT,
  Patient as PatientT,
  PatientRecord,
  Prescription as PrescriptionT,
  Role,
  Vitals as VitalsT,
} from '../shared/types.js'
import { ApiError, requireFields } from '../utils/ApiError.js'
import { maskName } from '../utils/format.js'
import { EMAIL_RE, hashPassword, publicUser } from './auth.controller.js'

const TEMP_PASSWORD = 'Welcome@123'
const q = (req: Request, key: string) => (typeof req.query[key] === 'string' ? (req.query[key] as string) : '')
const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

function defaultAvailability(): DayAvailability[] {
  return Array.from({ length: 7 }, (_, day) => ({
    day,
    enabled: day !== 0,
    sessions: day !== 0 ? [{ start: '10:00', end: '13:00' }, { start: '17:00', end: '19:00' }] : [],
  }))
}

async function newUser(data: { name: string; email: string; phone?: string; role: Role; password?: string }) {
  const email = data.email.trim().toLowerCase()
  if (!EMAIL_RE.test(email)) throw new ApiError(400, 'Enter a valid email address.')
  if (await User.exists({ email })) throw new ApiError(409, 'A user with this email already exists.')
  const user = await User.create({
    name: data.name.trim(),
    email,
    phone: data.phone?.trim() ?? '',
    role: data.role,
    provider: 'local',
    passwordHash: await hashPassword(data.password || TEMP_PASSWORD),
  })
  return out<UserFields>(user)
}

async function newPatientProfile(userId: string, data: Partial<PatientT>) {
  const patient = await Patient.create({
    userId,
    code: await nextCode('PAT'),
    gender: data.gender ?? 'other',
    dob: data.dob ?? '',
    bloodGroup: data.bloodGroup ?? '',
    address: data.address ?? '',
    emergencyContact: data.emergencyContact ?? { name: '', phone: '', relation: '' },
    allergies: data.allergies ?? [],
    chronicConditions: data.chronicConditions ?? [],
    heightCm: data.heightCm,
  })
  return out<PatientT>(patient)
}

// =========================== Users (admin) ===========================

export async function listUsers(req: Request, res: Response) {
  const filter: Record<string, unknown> = {}
  if (q(req, 'role')) filter.role = q(req, 'role')
  if (q(req, 'status') === 'active') filter.isActive = true
  if (q(req, 'status') === 'inactive') filter.isActive = false
  const search = q(req, 'q')
  if (search) {
    const re = new RegExp(escapeRegex(search), 'i')
    filter.$or = [{ name: re }, { email: re }, { phone: re }]
  }
  const users = await User.find(filter).sort({ createdAt: -1 }).lean()
  res.json(outAll<UserFields>(users).map(publicUser))
}

export async function createUser(req: Request, res: Response) {
  const body = req.body as { name: string; email: string; phone: string; role: Role; password?: string; doctor?: Partial<DoctorT>; patient?: Partial<PatientT> }
  requireFields(body, ['name', 'email', 'role'])
  if (!['patient', 'doctor', 'receptionist', 'lab', 'admin'].includes(body.role)) throw new ApiError(400, 'Choose a valid role.')
  if (body.role === 'doctor') {
    const d = body.doctor ?? {}
    if (!d.departmentId) throw new ApiError(400, 'Choose a department for the doctor.')
    if (!(await Department.exists({ _id: d.departmentId }))) throw new ApiError(400, 'That department does not exist.')
  }
  const user = await newUser(body)
  try {
    if (user.role === 'doctor') {
      const d = body.doctor ?? {}
      const [dept, settings] = await Promise.all([Department.findById(d.departmentId).lean(), Settings.findById('clinic').lean()])
      await Doctor.create({
        userId: user.id,
        departmentId: d.departmentId,
        specialization: d.specialization || dept?.specialistTitle || 'Doctor',
        qualification: d.qualification || 'MBBS',
        registrationNo: d.registrationNo || `MMC-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 89999)}`,
        experienceYears: Number(d.experienceYears ?? 1),
        fee: Number(d.fee ?? 500),
        bio: d.bio ?? '',
        languages: d.languages ?? ['English', 'Hindi'],
        slotMinutes: Number(d.slotMinutes ?? settings?.defaultSlotMinutes ?? 20),
        availability: defaultAvailability(),
        room: d.room ?? '',
        videoConsult: d.videoConsult ?? true,
        leaves: [],
      })
    }
    if (user.role === 'patient') await newPatientProfile(user.id, body.patient ?? {})
  } catch (err) {
    await User.deleteOne({ _id: user.id }) // don't leave a half-created account behind
    throw err
  }
  await Promise.all([
    audit(req, 'Created user', 'User', `Added ${user.role} ${user.name}`, user.id),
    notify(user.id, 'system', 'Welcome to MediConnect', 'Your account was created by the clinic administrator. Please change your password after logging in.', '/profile'),
  ])
  res.status(201).json({ user: publicUser(user), tempPassword: body.password ? undefined : TEMP_PASSWORD })
}

export async function updateUser(req: Request, res: Response) {
  const user = await User.findById(req.params.id)
  if (!user) throw new ApiError(404, 'User not found.')
  const { name, phone, email } = req.body as { name?: string; phone?: string; email?: string }
  if (name !== undefined) user.name = name.trim()
  if (phone !== undefined) user.phone = phone.trim()
  if (email !== undefined) {
    const e = email.trim().toLowerCase()
    if (!EMAIL_RE.test(e)) throw new ApiError(400, 'Enter a valid email address.')
    if (await User.exists({ email: e, _id: { $ne: user._id } })) throw new ApiError(409, 'Another user already uses this email.')
    user.email = e
  }
  await user.save()
  await audit(req, 'Updated user', 'User', `Edited ${user.name}`, user._id)
  res.json(publicUser(out<UserFields>(user)))
}

export async function setUserStatus(req: Request, res: Response) {
  const user = await User.findById(req.params.id)
  if (!user) throw new ApiError(404, 'User not found.')
  if (user._id === me(req).id) throw new ApiError(400, 'You cannot deactivate your own account.')
  user.isActive = Boolean(req.body.isActive)
  await user.save()
  await audit(req, user.isActive ? 'Activated user' : 'Deactivated user', 'User', user.name, user._id)
  res.json(publicUser(out<UserFields>(user)))
}

export async function resetUserPassword(req: Request, res: Response) {
  const user = await User.findById(req.params.id)
  if (!user) throw new ApiError(404, 'User not found.')
  user.passwordHash = await hashPassword(TEMP_PASSWORD)
  user.passwordVersion = (user.passwordVersion ?? 0) + 1
  await user.save()
  await audit(req, 'Reset password', 'User', `Temporary password set for ${user.name}`, user._id)
  res.status(201).json({ tempPassword: TEMP_PASSWORD })
}

export async function deleteUser(req: Request, res: Response) {
  const user = await User.findById(req.params.id).lean()
  if (!user) throw new ApiError(404, 'User not found.')
  if (user._id === me(req).id) throw new ApiError(400, 'You cannot delete your own account.')
  const [patient, doctor] = await Promise.all([Patient.findOne({ userId: user._id }).lean(), Doctor.findOne({ userId: user._id }).lean()])
  const or: Record<string, string>[] = []
  if (patient) or.push({ patientId: patient._id })
  if (doctor) or.push({ doctorId: doctor._id })
  if (or.length && (await Appointment.exists({ $or: or }))) {
    throw new ApiError(409, 'This user has medical records, so they cannot be deleted. Deactivate the account instead.')
  }
  await Promise.all([User.deleteOne({ _id: user._id }), Patient.deleteMany({ userId: user._id }), Doctor.deleteMany({ userId: user._id })])
  await audit(req, 'Deleted user', 'User', user.name, user._id)
  res.json({ ok: true })
}

// =========================== Departments ===========================

export async function listDepartments(_req: Request, res: Response) {
  res.json(outAll<DepartmentT>(await Department.find().sort({ name: 1 }).lean()))
}

export async function createDepartment(req: Request, res: Response) {
  const body = req.body as Partial<DepartmentT>
  requireFields(body as Record<string, unknown>, ['name', 'specialistTitle'])
  const dept = await Department.create({
    name: body.name!.trim(),
    specialistTitle: body.specialistTitle!.trim(),
    description: body.description ?? '',
    icon: body.icon || 'Stethoscope',
    isActive: body.isActive ?? true,
  })
  await audit(req, 'Created department', 'Department', dept.name, dept._id)
  res.status(201).json(out<DepartmentT>(dept))
}

export async function updateDepartment(req: Request, res: Response) {
  const dept = await Department.findById(req.params.id)
  if (!dept) throw new ApiError(404, 'Department not found.')
  const allowed = ['name', 'description', 'icon', 'specialistTitle', 'isActive'] as const
  for (const key of allowed) if (req.body[key] !== undefined) dept.set(key, req.body[key])
  await dept.save()
  await audit(req, 'Updated department', 'Department', dept.name, dept._id)
  res.json(out<DepartmentT>(dept))
}

export async function deleteDepartment(req: Request, res: Response) {
  const dept = await Department.findById(req.params.id).lean()
  if (!dept) throw new ApiError(404, 'Department not found.')
  if (await Doctor.exists({ departmentId: dept._id })) {
    throw new ApiError(409, 'Move or remove the doctors in this department first, or mark it inactive.')
  }
  await Department.deleteOne({ _id: dept._id })
  await audit(req, 'Deleted department', 'Department', dept.name, dept._id)
  res.json({ ok: true })
}

// =========================== Doctors ===========================

export async function listDoctors(req: Request, res: Response) {
  const filter: Record<string, unknown> = {}
  if (q(req, 'departmentId')) filter.departmentId = q(req, 'departmentId')
  let list = await popDoctors(outAll<DoctorT>(await Doctor.find(filter).lean()))
  if (q(req, 'all') !== '1') list = list.filter((d) => d.user?.isActive)
  const search = q(req, 'q').toLowerCase()
  if (search) {
    list = list.filter(
      (d) => d.user?.name.toLowerCase().includes(search) || d.specialization.toLowerCase().includes(search) || d.department?.name.toLowerCase().includes(search),
    )
  }
  res.json(list.sort((a, b) => b.rating - a.rating))
}

export async function getMyDoctor(req: Request, res: Response) {
  res.json(await one(popDoctors, await myDoctor(req)))
}

async function findDoctor(id: string): Promise<DoctorT> {
  const d = await Doctor.findById(id).lean()
  if (!d) throw new ApiError(404, 'Doctor not found.')
  return out<DoctorT>(d)
}

export async function getDoctor(req: Request, res: Response) {
  res.json(await one(popDoctors, await findDoctor(String(req.params.id))))
}

export async function doctorSlots(req: Request, res: Response) {
  const doctor = await findDoctor(String(req.params.id))
  if (!q(req, 'date')) throw new ApiError(400, 'Choose a date.')
  res.json(await getSlots(doctor, q(req, 'date'), q(req, 'ignore') || undefined))
}

export async function doctorReviews(req: Request, res: Response) {
  const doctor = await findDoctor(String(req.params.id))
  const rated = await Appointment.find({ doctorId: doctor.id, rating: { $exists: true } })
    .sort({ 'rating.createdAt': -1 })
    .limit(20)
    .lean()
  const patients = await popPatients(outAll<PatientT>(await Patient.find({ _id: { $in: rated.map((a) => a.patientId) } }).lean()))
  const nameOf = new Map(patients.map((p) => [p.id, p.user?.name ?? 'Patient']))
  res.json(
    rated.map((a) => ({
      stars: a.rating!.stars,
      comment: a.rating!.comment,
      createdAt: a.rating!.createdAt,
      patientName: maskName(nameOf.get(a.patientId) ?? 'Patient'),
    })),
  )
}

export async function updateMySchedule(req: Request, res: Response) {
  const mine = await myDoctor(req)
  const doctor = await Doctor.findById(mine.id)
  if (!doctor) throw new ApiError(404, 'Doctor profile not found.')
  const { availability, slotMinutes, leaves, videoConsult } = req.body as Partial<DoctorT>
  if (availability) {
    for (const day of availability) {
      for (const s of day.sessions) {
        if (!/^\d{2}:\d{2}$/.test(s.start) || !/^\d{2}:\d{2}$/.test(s.end)) throw new ApiError(400, 'Use times like 09:30.')
        if (s.start >= s.end) throw new ApiError(400, `On ${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][day.day]}, a session ends before it starts.`)
      }
    }
    doctor.set('availability', availability)
  }
  if (slotMinutes) doctor.slotMinutes = Math.max(5, Number(slotMinutes))
  if (leaves) doctor.set('leaves', [...new Set(leaves)].sort())
  if (videoConsult !== undefined) doctor.videoConsult = Boolean(videoConsult)
  await doctor.save()
  await audit(req, 'Updated schedule', 'Doctor', 'Changed availability', doctor._id)
  emitAll('doctors:changed', { doctorId: doctor._id })
  res.json(await one(popDoctors, out<DoctorT>(doctor)))
}

export async function updateDoctor(req: Request, res: Response) {
  const doctor = await Doctor.findById(req.params.id)
  if (!doctor) throw new ApiError(404, 'Doctor not found.')
  const allowed = ['departmentId', 'specialization', 'qualification', 'registrationNo', 'experienceYears', 'fee', 'bio', 'languages', 'room', 'videoConsult', 'slotMinutes'] as const
  for (const key of allowed) if (req.body[key] !== undefined) doctor.set(key, req.body[key])
  if (req.body.departmentId && !(await Department.exists({ _id: req.body.departmentId }))) throw new ApiError(400, 'That department does not exist.')
  doctor.fee = Number(doctor.fee)
  doctor.experienceYears = Number(doctor.experienceYears)
  await doctor.save()
  const user = await User.findById(doctor.userId).select('name').lean()
  await audit(req, 'Updated doctor', 'Doctor', `Edited profile of ${user?.name}`, doctor._id)
  res.json(await one(popDoctors, out<DoctorT>(doctor)))
}

// =========================== Patients ===========================

/** Who may open a patient's full record */
function assertRecordAccess(req: Request, patient: PatientT): void {
  const user = me(req)
  if (user.role === 'patient' && patient.userId !== user.id) throw new ApiError(403, 'You can only view your own records.')
}

async function buildRecord(patient: PatientT): Promise<PatientRecord> {
  const pid = patient.id
  const [vitals, consultations, prescriptions, labOrders, appointments] = await Promise.all([
    Vitals.find({ patientId: pid }).sort({ recordedAt: -1 }).lean(),
    Consultation.find({ patientId: pid }).sort({ createdAt: -1 }).lean(),
    Prescription.find({ patientId: pid }).sort({ createdAt: -1 }).lean(),
    LabOrder.find({ patientId: pid }).sort({ orderedAt: -1 }).lean(),
    Appointment.find({ patientId: pid }).sort({ date: -1, time: -1 }).lean(),
  ])
  const [p, c, r, l, a] = await Promise.all([
    one(popPatients, patient),
    popConsultations(outAll<ConsultationT>(consultations)),
    popPrescriptions(outAll<PrescriptionT>(prescriptions)),
    popLabOrders(outAll<LabOrderT>(labOrders)),
    popAppointments(outAll<AppointmentT>(appointments)),
  ])
  return { patient: p, vitals: outAll<VitalsT>(vitals), consultations: c, prescriptions: r, labOrders: l, appointments: a }
}

export async function listPatients(req: Request, res: Response) {
  const filter: Record<string, unknown> = {}
  if (q(req, 'mine') === '1' && me(req).role === 'doctor') {
    const doctor = await myDoctor(req)
    const ids = await Appointment.distinct('patientId', { doctorId: doctor.id, status: { $ne: 'cancelled' } })
    filter._id = { $in: ids }
  }
  let list = await popPatients(outAll<PatientT>(await Patient.find(filter).lean()))
  const search = q(req, 'q').toLowerCase()
  if (search) {
    const digits = search.replace(/\s/g, '')
    list = list.filter(
      (p) =>
        p.user?.name.toLowerCase().includes(search) ||
        p.code.toLowerCase().includes(search) ||
        p.user?.phone.replace(/\s/g, '').includes(digits) ||
        p.user?.email.toLowerCase().includes(search),
    )
  }
  res.json(list.sort((a, b) => (a.user?.name ?? '').localeCompare(b.user?.name ?? '')))
}

export async function createPatient(req: Request, res: Response) {
  const body = req.body as Partial<PatientT> & { name: string; email?: string; phone: string }
  requireFields(body as Record<string, unknown>, ['name', 'phone', 'gender'])
  const digits = body.phone.replace(/\D/g, '').slice(-10)
  const email = body.email?.trim() || `walkin.${digits || Date.now()}@patients.mediconnect.local`
  const user = await newUser({ name: body.name, email, phone: body.phone, role: 'patient' })
  let patient: PatientT
  try {
    patient = await newPatientProfile(user.id, body)
  } catch (err) {
    await User.deleteOne({ _id: user.id })
    throw err
  }
  await audit(req, 'Registered patient', 'Patient', `${user.name} (${patient.code})`, patient.id)
  emitAll('patients:changed', { patientId: patient.id })
  res.status(201).json({ patient: await one(popPatients, patient), tempPassword: TEMP_PASSWORD })
}

export async function getMyPatient(req: Request, res: Response) {
  res.json(await one(popPatients, await myPatient(req)))
}

export async function getMyRecord(req: Request, res: Response) {
  res.json(await buildRecord(await myPatient(req)))
}

async function findPatient(id: string): Promise<PatientT> {
  const p = await Patient.findById(id).lean()
  if (!p) throw new ApiError(404, 'Patient not found.')
  return out<PatientT>(p)
}

export async function getPatient(req: Request, res: Response) {
  const patient = await findPatient(String(req.params.id))
  assertRecordAccess(req, patient)
  res.json(await one(popPatients, patient))
}

export async function getPatientRecord(req: Request, res: Response) {
  const patient = await findPatient(String(req.params.id))
  assertRecordAccess(req, patient)
  if (me(req).role === 'lab') throw new ApiError(403, 'Lab staff can view test orders only.')
  res.json(await buildRecord(patient))
}

export async function updatePatient(req: Request, res: Response) {
  const patient = await Patient.findById(req.params.id)
  if (!patient) throw new ApiError(404, 'Patient not found.')
  const allowed = ['gender', 'dob', 'bloodGroup', 'address', 'emergencyContact', 'allergies', 'chronicConditions', 'heightCm'] as const
  for (const key of allowed) if (req.body[key] !== undefined) patient.set(key, req.body[key])
  await patient.save()
  const user = await User.findById(patient.userId)
  if (user && req.body.name) user.name = String(req.body.name).trim()
  if (user && req.body.phone) user.phone = String(req.body.phone).trim()
  if (user && (req.body.name || req.body.phone)) await user.save()
  await audit(req, 'Updated patient', 'Patient', `${user?.name} (${patient.code})`, patient._id)
  res.json(await one(popPatients, out<PatientT>(patient)))
}

// =========================== Landing page numbers ===========================

export async function publicStats(_req: Request, res: Response) {
  const [doctors, departments, patients, consultations, ratingAgg, dobs] = await Promise.all([
    Doctor.countDocuments(),
    Department.countDocuments({ isActive: true }),
    Patient.countDocuments(),
    Appointment.countDocuments({ status: 'completed' }),
    averageRating(),
    Patient.find({ dob: { $ne: '' } }).select('dob').lean(),
  ])
  const ages = dobs.filter((p) => p.dob).map((p) => differenceInYears(new Date(), parseISO(p.dob)))
  res.json({
    doctors,
    departments,
    patients,
    consultations,
    avgRating: ratingAgg.avg,
    youngestPatient: ages.length ? Math.min(...ages) : 0,
  })
}
