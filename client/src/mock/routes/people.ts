import { differenceInYears, parseISO } from 'date-fns'
import type { DayAvailability, Department, Doctor, Patient, PatientRecord, Role } from '@/types'
import { maskName } from '@/utils/format'
import { uid } from '@/utils/id'
import { hashPassword } from '../auth'
import type { StoredUser } from '../db'
import {
  audit,
  findOr404,
  getSlots,
  myDoctor,
  myPatient,
  nextCode,
  notify,
  popAppointment,
  popConsultation,
  popDoctor,
  popLabOrder,
  popPatient,
  popPrescription,
  publicUser,
  requireFields,
} from '../helpers'
import { api, ApiError, type Ctx } from '../router'

const TEMP_PASSWORD = 'Welcome@123'

function defaultAvailability(): DayAvailability[] {
  return Array.from({ length: 7 }, (_, day) => ({
    day,
    enabled: day !== 0,
    sessions: day !== 0 ? [{ start: '10:00', end: '13:00' }, { start: '17:00', end: '19:00' }] : [],
  }))
}

function newUser(ctx: Ctx, data: { name: string; email: string; phone: string; role: Role; password?: string }): StoredUser {
  const email = data.email.trim().toLowerCase()
  if (ctx.db.users.some((u) => u.email.toLowerCase() === email)) throw new ApiError(409, 'A user with this email already exists.')
  const user: StoredUser = {
    id: uid('u_'),
    name: data.name.trim(),
    email,
    phone: data.phone?.trim() ?? '',
    role: data.role,
    isActive: true,
    provider: 'local',
    createdAt: new Date().toISOString(),
    passwordHash: hashPassword(data.password || TEMP_PASSWORD),
  }
  ctx.db.users.push(user)
  return user
}

function newPatientProfile(ctx: Ctx, userId: string, data: Partial<Patient>): Patient {
  const patient: Patient = {
    id: uid('p_'),
    userId,
    code: nextCode(ctx.db, 'PAT'),
    gender: data.gender ?? 'other',
    dob: data.dob ?? '',
    bloodGroup: data.bloodGroup ?? '',
    address: data.address ?? '',
    emergencyContact: data.emergencyContact ?? { name: '', phone: '', relation: '' },
    allergies: data.allergies ?? [],
    chronicConditions: data.chronicConditions ?? [],
    heightCm: data.heightCm,
    createdAt: new Date().toISOString(),
  }
  ctx.db.patients.push(patient)
  return patient
}

/** Who may open a patient's full record */
function assertRecordAccess(ctx: Ctx, patient: Patient): void {
  const user = ctx.me()
  if (user.role === 'patient' && patient.userId !== user.id) throw new ApiError(403, 'You can only view your own records.')
}

function buildRecord(ctx: Ctx, patient: Patient): PatientRecord {
  const db = ctx.db
  const byNewest = <T,>(arr: T[], key: (x: T) => string) => [...arr].sort((a, b) => key(b).localeCompare(key(a)))
  return {
    patient: popPatient(db, patient),
    vitals: byNewest(db.vitals.filter((v) => v.patientId === patient.id), (v) => v.recordedAt),
    consultations: byNewest(db.consultations.filter((c) => c.patientId === patient.id), (c) => c.createdAt).map((c) => popConsultation(db, c)),
    prescriptions: byNewest(db.prescriptions.filter((r) => r.patientId === patient.id), (r) => r.createdAt).map((r) => popPrescription(db, r)),
    labOrders: byNewest(db.labOrders.filter((o) => o.patientId === patient.id), (o) => o.orderedAt).map((o) => popLabOrder(db, o)),
    appointments: byNewest(db.appointments.filter((a) => a.patientId === patient.id), (a) => a.date + a.time).map((a) => popAppointment(db, a)),
  }
}

export function registerPeopleRoutes(): void {
  // ---------------- Users (admin) ----------------
  api.get('/users', (ctx) => {
    const { role, q, status } = ctx.query
    let list = ctx.db.users
    if (role) list = list.filter((u) => u.role === role)
    if (status === 'active') list = list.filter((u) => u.isActive)
    if (status === 'inactive') list = list.filter((u) => !u.isActive)
    if (q) {
      const s = q.toLowerCase()
      list = list.filter((u) => u.name.toLowerCase().includes(s) || u.email.toLowerCase().includes(s) || u.phone.includes(s))
    }
    return [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(publicUser)
  }, { roles: ['admin'] })

  api.post('/users', (ctx) => {
    const body = ctx.body as { name: string; email: string; phone: string; role: Role; password?: string; doctor?: Partial<Doctor>; patient?: Partial<Patient> }
    requireFields(body, ['name', 'email', 'role'])
    const user = newUser(ctx, body)
    if (user.role === 'doctor') {
      const d = body.doctor ?? {}
      if (!d.departmentId) throw new ApiError(400, 'Choose a department for the doctor.')
      const dept = ctx.db.departments.find((x) => x.id === d.departmentId)
      ctx.db.doctors.push({
        id: uid('d_'),
        userId: user.id,
        departmentId: d.departmentId,
        specialization: d.specialization || dept?.specialistTitle || 'Doctor',
        qualification: d.qualification || 'MBBS',
        registrationNo: d.registrationNo || `MMC-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 89999)}`,
        experienceYears: Number(d.experienceYears ?? 1),
        fee: Number(d.fee ?? 500),
        bio: d.bio ?? '',
        languages: d.languages ?? ['English', 'Hindi'],
        rating: 0,
        ratingCount: 0,
        slotMinutes: Number(d.slotMinutes ?? ctx.db.settings.defaultSlotMinutes),
        availability: defaultAvailability(),
        room: d.room ?? '',
        videoConsult: d.videoConsult ?? true,
        leaves: [],
      })
    }
    if (user.role === 'patient') newPatientProfile(ctx, user.id, body.patient ?? {})
    audit(ctx, 'Created user', 'User', `Added ${user.role} ${user.name}`, user.id)
    notify(ctx, user.id, 'system', 'Welcome to MediConnect', 'Your account was created by the clinic administrator. Please change your password after logging in.', '/profile')
    return { user: publicUser(user), tempPassword: body.password ? undefined : TEMP_PASSWORD }
  }, { roles: ['admin'] })

  api.patch('/users/:id', (ctx) => {
    const user = findOr404(ctx.db.users, ctx.params.id, 'User')
    const { name, phone, email } = ctx.body as { name?: string; phone?: string; email?: string }
    if (name !== undefined) user.name = name.trim()
    if (phone !== undefined) user.phone = phone.trim()
    if (email !== undefined) {
      const e = email.trim().toLowerCase()
      if (ctx.db.users.some((u) => u.id !== user.id && u.email === e)) throw new ApiError(409, 'Another user already uses this email.')
      user.email = e
    }
    audit(ctx, 'Updated user', 'User', `Edited ${user.name}`, user.id)
    return publicUser(user)
  }, { roles: ['admin'] })

  api.patch('/users/:id/status', (ctx) => {
    const user = findOr404(ctx.db.users, ctx.params.id, 'User')
    if (user.id === ctx.me().id) throw new ApiError(400, 'You cannot deactivate your own account.')
    user.isActive = Boolean(ctx.body.isActive)
    audit(ctx, user.isActive ? 'Activated user' : 'Deactivated user', 'User', user.name, user.id)
    return publicUser(user)
  }, { roles: ['admin'] })

  api.post('/users/:id/reset-password', (ctx) => {
    const user = findOr404(ctx.db.users, ctx.params.id, 'User')
    user.passwordHash = hashPassword(TEMP_PASSWORD)
    audit(ctx, 'Reset password', 'User', `Temporary password set for ${user.name}`, user.id)
    return { tempPassword: TEMP_PASSWORD }
  }, { roles: ['admin'] })

  api.delete('/users/:id', (ctx) => {
    const user = findOr404(ctx.db.users, ctx.params.id, 'User')
    if (user.id === ctx.me().id) throw new ApiError(400, 'You cannot delete your own account.')
    const patient = ctx.db.patients.find((p) => p.userId === user.id)
    const doctor = ctx.db.doctors.find((d) => d.userId === user.id)
    const hasRecords = ctx.db.appointments.some((a) => a.patientId === patient?.id || a.doctorId === doctor?.id)
    if (hasRecords) throw new ApiError(409, 'This user has medical records, so they cannot be deleted. Deactivate the account instead.')
    ctx.db.users = ctx.db.users.filter((u) => u.id !== user.id)
    ctx.db.patients = ctx.db.patients.filter((p) => p.userId !== user.id)
    ctx.db.doctors = ctx.db.doctors.filter((d) => d.userId !== user.id)
    audit(ctx, 'Deleted user', 'User', user.name, user.id)
    return { ok: true }
  }, { roles: ['admin'] })

  // ---------------- Departments ----------------
  api.get('/departments', (ctx) => ctx.db.departments, { public: true })

  api.post('/departments', (ctx) => {
    const body = ctx.body as Partial<Department>
    requireFields(body as Record<string, unknown>, ['name', 'specialistTitle'])
    const dept: Department = {
      id: uid('dep_'),
      name: body.name!.trim(),
      specialistTitle: body.specialistTitle!.trim(),
      description: body.description ?? '',
      icon: body.icon || 'Stethoscope',
      isActive: body.isActive ?? true,
    }
    ctx.db.departments.push(dept)
    audit(ctx, 'Created department', 'Department', dept.name, dept.id)
    return dept
  }, { roles: ['admin'] })

  api.patch('/departments/:id', (ctx) => {
    const dept = findOr404(ctx.db.departments, ctx.params.id, 'Department')
    Object.assign(dept, ctx.body, { id: dept.id })
    audit(ctx, 'Updated department', 'Department', dept.name, dept.id)
    return dept
  }, { roles: ['admin'] })

  api.delete('/departments/:id', (ctx) => {
    const dept = findOr404(ctx.db.departments, ctx.params.id, 'Department')
    if (ctx.db.doctors.some((d) => d.departmentId === dept.id)) {
      throw new ApiError(409, 'Move or remove the doctors in this department first, or mark it inactive.')
    }
    ctx.db.departments = ctx.db.departments.filter((d) => d.id !== dept.id)
    audit(ctx, 'Deleted department', 'Department', dept.name, dept.id)
    return { ok: true }
  }, { roles: ['admin'] })

  // ---------------- Doctors ----------------
  api.get('/doctors', (ctx) => {
    const { departmentId, q, all } = ctx.query
    let list = ctx.db.doctors.filter((d) => all === '1' || ctx.db.users.find((u) => u.id === d.userId)?.isActive)
    if (departmentId) list = list.filter((d) => d.departmentId === departmentId)
    let populated = list.map((d) => popDoctor(ctx.db, d))
    if (q) {
      const s = q.toLowerCase()
      populated = populated.filter(
        (d) => d.user?.name.toLowerCase().includes(s) || d.specialization.toLowerCase().includes(s) || d.department?.name.toLowerCase().includes(s),
      )
    }
    return populated.sort((a, b) => b.rating - a.rating)
  }, { public: true })

  api.get('/doctors/me', (ctx) => popDoctor(ctx.db, myDoctor(ctx)), { roles: ['doctor'] })

  api.get('/doctors/:id', (ctx) => popDoctor(ctx.db, findOr404(ctx.db.doctors, ctx.params.id, 'Doctor')), { public: true })

  api.get('/doctors/:id/slots', (ctx) => {
    const doctor = findOr404(ctx.db.doctors, ctx.params.id, 'Doctor')
    if (!ctx.query.date) throw new ApiError(400, 'Choose a date.')
    return getSlots(ctx.db, doctor, ctx.query.date, ctx.query.ignore)
  }, { public: true })

  api.get('/doctors/:id/reviews', (ctx) => {
    const doctor = findOr404(ctx.db.doctors, ctx.params.id, 'Doctor')
    return ctx.db.appointments
      .filter((a) => a.doctorId === doctor.id && a.rating)
      .sort((a, b) => (b.rating!.createdAt).localeCompare(a.rating!.createdAt))
      .slice(0, 20)
      .map((a) => {
        const p = ctx.db.patients.find((x) => x.id === a.patientId)
        const name = p ? ctx.db.users.find((u) => u.id === p.userId)?.name ?? 'Patient' : 'Patient'
        return { stars: a.rating!.stars, comment: a.rating!.comment, createdAt: a.rating!.createdAt, patientName: maskName(name) }
      })
  }, { public: true })

  api.patch('/doctors/me/schedule', (ctx) => {
    const doctor = myDoctor(ctx)
    const { availability, slotMinutes, leaves, videoConsult } = ctx.body as Partial<Doctor>
    if (availability) {
      for (const day of availability) {
        for (const s of day.sessions) {
          if (s.start >= s.end) throw new ApiError(400, `On ${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][day.day]}, a session ends before it starts.`)
        }
      }
      doctor.availability = availability
    }
    if (slotMinutes) doctor.slotMinutes = Number(slotMinutes)
    if (leaves) doctor.leaves = [...new Set(leaves)].sort()
    if (videoConsult !== undefined) doctor.videoConsult = videoConsult
    audit(ctx, 'Updated schedule', 'Doctor', 'Changed availability', doctor.id)
    ctx.emit('doctors:changed', { doctorId: doctor.id })
    return popDoctor(ctx.db, doctor)
  }, { roles: ['doctor'] })

  api.patch('/doctors/:id', (ctx) => {
    const doctor = findOr404(ctx.db.doctors, ctx.params.id, 'Doctor')
    const allowed: (keyof Doctor)[] = ['departmentId', 'specialization', 'qualification', 'registrationNo', 'experienceYears', 'fee', 'bio', 'languages', 'room', 'videoConsult', 'slotMinutes']
    for (const key of allowed) {
      if (ctx.body[key] !== undefined) (doctor as unknown as Record<string, unknown>)[key] = ctx.body[key]
    }
    doctor.fee = Number(doctor.fee)
    doctor.experienceYears = Number(doctor.experienceYears)
    audit(ctx, 'Updated doctor', 'Doctor', `Edited profile of ${ctx.db.users.find((u) => u.id === doctor.userId)?.name}`, doctor.id)
    return popDoctor(ctx.db, doctor)
  }, { roles: ['admin'] })

  // ---------------- Patients ----------------
  api.get('/patients', (ctx) => {
    const { q, mine } = ctx.query
    let list = ctx.db.patients
    if (mine === '1' && ctx.me().role === 'doctor') {
      const doctor = myDoctor(ctx)
      const ids = new Set(ctx.db.appointments.filter((a) => a.doctorId === doctor.id && a.status !== 'cancelled').map((a) => a.patientId))
      list = list.filter((p) => ids.has(p.id))
    }
    let populated = list.map((p) => popPatient(ctx.db, p))
    if (q) {
      const s = q.toLowerCase()
      populated = populated.filter(
        (p) => p.user?.name.toLowerCase().includes(s) || p.code.toLowerCase().includes(s) || p.user?.phone.replace(/\s/g, '').includes(s.replace(/\s/g, '')) || p.user?.email.toLowerCase().includes(s),
      )
    }
    return populated.sort((a, b) => (a.user?.name ?? '').localeCompare(b.user?.name ?? ''))
  }, { roles: ['doctor', 'receptionist', 'admin', 'lab'] })

  api.post('/patients', (ctx) => {
    const body = ctx.body as Partial<Patient> & { name: string; email?: string; phone: string }
    requireFields(body as Record<string, unknown>, ['name', 'phone', 'gender'])
    const digits = body.phone.replace(/\D/g, '').slice(-10)
    const email = body.email?.trim() || `walkin.${digits || Date.now()}@patients.mediconnect.demo`
    const user = newUser(ctx, { name: body.name, email, phone: body.phone, role: 'patient' })
    const patient = newPatientProfile(ctx, user.id, body)
    audit(ctx, 'Registered patient', 'Patient', `${user.name} (${patient.code})`, patient.id)
    ctx.emit('patients:changed', { patientId: patient.id })
    return { patient: popPatient(ctx.db, patient), tempPassword: TEMP_PASSWORD }
  }, { roles: ['receptionist', 'admin'] })

  api.get('/patients/me', (ctx) => popPatient(ctx.db, myPatient(ctx)), { roles: ['patient'] })

  api.get('/patients/me/record', (ctx) => buildRecord(ctx, myPatient(ctx)), { roles: ['patient'] })

  api.get('/patients/:id', (ctx) => {
    const patient = findOr404(ctx.db.patients, ctx.params.id, 'Patient')
    assertRecordAccess(ctx, patient)
    return popPatient(ctx.db, patient)
  })

  api.get('/patients/:id/record', (ctx) => {
    const patient = findOr404(ctx.db.patients, ctx.params.id, 'Patient')
    assertRecordAccess(ctx, patient)
    if (ctx.me().role === 'lab') throw new ApiError(403, 'Lab staff can view test orders only.')
    return buildRecord(ctx, patient)
  })

  api.patch('/patients/:id', (ctx) => {
    const patient = findOr404(ctx.db.patients, ctx.params.id, 'Patient')
    const allowed: (keyof Patient)[] = ['gender', 'dob', 'bloodGroup', 'address', 'emergencyContact', 'allergies', 'chronicConditions', 'heightCm']
    for (const key of allowed) {
      if (ctx.body[key] !== undefined) (patient as unknown as Record<string, unknown>)[key] = ctx.body[key]
    }
    const user = ctx.db.users.find((u) => u.id === patient.userId)
    if (user && ctx.body.name) user.name = String(ctx.body.name).trim()
    if (user && ctx.body.phone) user.phone = String(ctx.body.phone).trim()
    audit(ctx, 'Updated patient', 'Patient', `${user?.name} (${patient.code})`, patient.id)
    return popPatient(ctx.db, patient)
  }, { roles: ['doctor', 'receptionist', 'admin'] })

  // Small public summary for the landing page
  api.get('/public/stats', (ctx) => {
    const completed = ctx.db.appointments.filter((a) => a.status === 'completed')
    const rated = completed.filter((a) => a.rating)
    const ages = ctx.db.patients.filter((p) => p.dob).map((p) => differenceInYears(new Date(), parseISO(p.dob)))
    return {
      doctors: ctx.db.doctors.length,
      departments: ctx.db.departments.filter((d) => d.isActive).length,
      patients: ctx.db.patients.length,
      consultations: completed.length,
      avgRating: rated.length ? Math.round((rated.reduce((s, a) => s + a.rating!.stars, 0) / rated.length) * 10) / 10 : 0,
      youngestPatient: ages.length ? Math.min(...ages) : 0,
    }
  }, { public: true })
}
