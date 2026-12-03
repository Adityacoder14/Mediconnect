import type {
  AiAssessment,
  Appointment,
  AppointmentStatus,
  AppointmentType,
  Consultation,
  DoctorQueue,
  Invoice,
  LabOrder,
  Medicine,
  Prescription,
  QueueEntry,
  Vitals,
} from '@/types'
import { formatTime, maskName } from '@/utils/format'
import { randomCode, uid } from '@/utils/id'
import {
  assertSlotFree,
  audit,
  doctorName,
  findOr404,
  isStaff,
  myDoctor,
  myPatient,
  nextCode,
  notify,
  notifyRole,
  patientName,
  popAppointment,
  popConsultation,
  popInvoice,
  popLabOrder,
  popPrescription,
  requireFields,
  todayStr,
} from '../helpers'
import { api, ApiError, type Ctx } from '../router'

/** Only the people involved (or staff) may touch an appointment */
function loadForUser(ctx: Ctx, id: string): Appointment {
  const appt = findOr404(ctx.db.appointments, id, 'Appointment')
  const user = ctx.me()
  if (user.role === 'patient' && appt.patientId !== myPatient(ctx).id) throw new ApiError(403, 'This is not your appointment.')
  if (user.role === 'doctor' && appt.doctorId !== myDoctor(ctx).id) throw new ApiError(403, 'This appointment belongs to another doctor.')
  if (user.role === 'lab') throw new ApiError(403, 'Lab staff cannot manage appointments.')
  return appt
}

function doctorUserId(ctx: Ctx, doctorId: string): string | undefined {
  return ctx.db.doctors.find((d) => d.id === doctorId)?.userId
}

function patientUserId(ctx: Ctx, patientId: string): string | undefined {
  return ctx.db.patients.find((p) => p.id === patientId)?.userId
}

function changed(ctx: Ctx, appt: Appointment) {
  ctx.emit('appointments:changed', { appointmentId: appt.id, doctorId: appt.doctorId, patientId: appt.patientId })
  if (appt.date === todayStr()) ctx.emit('queue:updated', { doctorId: appt.doctorId })
}

function buildQueue(ctx: Ctx, date: string, mask: boolean): DoctorQueue[] {
  const todays = ctx.db.appointments.filter((a) => a.date === date)
  const doctorIds = [...new Set(todays.map((a) => a.doctorId))]
  return doctorIds
    .map((doctorId) => {
      const doctor = ctx.db.doctors.find((d) => d.id === doctorId)!
      const list = todays.filter((a) => a.doctorId === doctorId)
      const toEntry = (a: Appointment): QueueEntry => {
        const name = patientName(ctx.db, a.patientId)
        return { appointmentId: a.id, token: a.tokenNumber ?? 0, patientName: mask ? maskName(name) : name, checkedInAt: a.checkedInAt, status: a.status, type: a.type }
      }
      const serving = list.find((a) => a.status === 'in_consultation')
      return {
        doctorId,
        doctorName: doctorName(ctx.db, doctorId),
        specialization: doctor.specialization,
        room: doctor.room,
        nowServing: serving ? toEntry(serving) : null,
        waiting: list.filter((a) => a.status === 'checked_in').sort((a, b) => (a.tokenNumber ?? 0) - (b.tokenNumber ?? 0)).map(toEntry),
        completedCount: list.filter((a) => a.status === 'completed').length,
      }
    })
    .filter((q) => q.nowServing || q.waiting.length || q.completedCount)
    .sort((a, b) => a.doctorName.localeCompare(b.doctorName))
}

export function registerAppointmentRoutes(): void {
  api.get('/appointments', (ctx) => {
    const user = ctx.me()
    const { status, date, from, to, doctorId, patientId, q, sort } = ctx.query
    let list = ctx.db.appointments
    if (user.role === 'patient') list = list.filter((a) => a.patientId === myPatient(ctx).id)
    else if (user.role === 'doctor') list = list.filter((a) => a.doctorId === myDoctor(ctx).id)
    else if (user.role === 'lab') throw new ApiError(403, 'Lab staff cannot view appointments.')
    if (status) {
      const statuses = status.split(',')
      list = list.filter((a) => statuses.includes(a.status))
    }
    if (date) list = list.filter((a) => a.date === date)
    if (from) list = list.filter((a) => a.date >= from)
    if (to) list = list.filter((a) => a.date <= to)
    if (doctorId) list = list.filter((a) => a.doctorId === doctorId)
    if (patientId) list = list.filter((a) => a.patientId === patientId)
    let populated = list.map((a) => popAppointment(ctx.db, a))
    if (q) {
      const s = q.toLowerCase()
      populated = populated.filter(
        (a) => a.code.toLowerCase().includes(s) || a.patient?.user?.name.toLowerCase().includes(s) || a.doctor?.user?.name.toLowerCase().includes(s) || a.reason.toLowerCase().includes(s),
      )
    }
    const dir = sort === 'asc' ? 1 : -1
    return populated.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time) * dir)
  })

  api.get('/appointments/:id', (ctx) => popAppointment(ctx.db, loadForUser(ctx, ctx.params.id)))

  api.post('/appointments', (ctx) => {
    const user = ctx.me()
    const body = ctx.body as { doctorId: string; date: string; time: string; type?: AppointmentType; reason?: string; patientId?: string; aiAssessment?: AiAssessment }
    requireFields(body, ['doctorId', 'date', 'time'])
    let patientId: string
    if (user.role === 'patient') patientId = myPatient(ctx).id
    else if (user.role === 'receptionist' || user.role === 'admin') {
      if (!body.patientId) throw new ApiError(400, 'Choose a patient.')
      patientId = findOr404(ctx.db.patients, body.patientId, 'Patient').id
    } else throw new ApiError(403, 'Only patients and reception can book appointments.')

    const doctor = findOr404(ctx.db.doctors, body.doctorId, 'Doctor')
    assertSlotFree(ctx.db, doctor, body.date, body.time)
    const clash = ctx.db.appointments.find((a) => a.patientId === patientId && a.date === body.date && a.time === body.time && a.status !== 'cancelled')
    if (clash) throw new ApiError(409, 'This patient already has an appointment at that time.')

    const type: AppointmentType = body.type === 'video' && doctor.videoConsult ? 'video' : 'in_person'
    const appt: Appointment = {
      id: uid('a_'),
      code: nextCode(ctx.db, 'APT'),
      patientId,
      doctorId: doctor.id,
      date: body.date,
      time: body.time,
      type,
      status: 'confirmed',
      reason: body.reason?.trim() || 'General consultation',
      aiAssessment: body.aiAssessment,
      bookedBy: user.id,
      createdAt: new Date().toISOString(),
    }
    if (type === 'video') appt.meetingLink = `https://meet.jit.si/MediConnect-${appt.code}-${randomCode(6)}`
    ctx.db.appointments.push(appt)

    const pName = patientName(ctx.db, patientId)
    const dName = doctorName(ctx.db, doctor.id)
    const when = `${appt.date} at ${formatTime(appt.time)}`
    const pUser = patientUserId(ctx, patientId)
    const dUser = doctorUserId(ctx, doctor.id)
    if (pUser) notify(ctx, pUser, 'appointment', 'Appointment confirmed', `${dName}, ${when}${type === 'video' ? ' (video consultation)' : ''}. Booking ID ${appt.code}.`, '/patient/appointments')
    if (dUser) notify(ctx, dUser, 'appointment', 'New appointment', `${pName} booked ${when}${appt.aiAssessment ? ' with an AI pre-assessment' : ''}.`, '/doctor/appointments')
    audit(ctx, 'Booked appointment', 'Appointment', `${appt.code}: ${pName} with ${dName} on ${when}`, appt.id)
    changed(ctx, appt)
    return popAppointment(ctx.db, appt)
  }, { roles: ['patient', 'receptionist', 'admin'] })

  api.patch('/appointments/:id/status', (ctx) => {
    const user = ctx.me()
    const appt = loadForUser(ctx, ctx.params.id)
    const { status, reason } = ctx.body as { status: AppointmentStatus; reason?: string }
    const pUser = patientUserId(ctx, appt.patientId)
    const dUser = doctorUserId(ctx, appt.doctorId)
    const pName = patientName(ctx.db, appt.patientId)
    const dName = doctorName(ctx.db, appt.doctorId)
    const now = new Date().toISOString()

    if (appt.status === 'completed' || appt.status === 'cancelled') {
      throw new ApiError(400, `This appointment is already ${appt.status}.`)
    }

    switch (status) {
      case 'checked_in': {
        if (!['receptionist', 'admin', 'doctor'].includes(user.role)) throw new ApiError(403, 'Reception checks patients in.')
        if (appt.status !== 'confirmed') throw new ApiError(400, 'Only confirmed appointments can be checked in.')
        if (appt.date !== todayStr()) throw new ApiError(400, 'Patients can only be checked in on the day of the appointment.')
        const maxToken = Math.max(0, ...ctx.db.appointments.filter((a) => a.doctorId === appt.doctorId && a.date === appt.date).map((a) => a.tokenNumber ?? 0))
        appt.tokenNumber = maxToken + 1
        appt.status = 'checked_in'
        appt.checkedInAt = now
        if (pUser) notify(ctx, pUser, 'queue', 'You are checked in', `Your token number is ${appt.tokenNumber} for ${dName}. Please wait to be called.`, '/patient/appointments')
        if (dUser) notify(ctx, dUser, 'queue', 'Patient checked in', `${pName} checked in. Token ${appt.tokenNumber}.`, '/doctor')
        audit(ctx, 'Checked in patient', 'Appointment', `${appt.code}: ${pName}, token ${appt.tokenNumber}`, appt.id)
        break
      }
      case 'in_consultation': {
        if (user.role !== 'doctor') throw new ApiError(403, 'Only the doctor can start a consultation.')
        if (appt.status !== 'checked_in' && !(appt.status === 'confirmed' && appt.type === 'video')) {
          throw new ApiError(400, 'Check the patient in at reception first.')
        }
        const busy = ctx.db.appointments.find((a) => a.doctorId === appt.doctorId && a.status === 'in_consultation' && a.id !== appt.id)
        if (busy) throw new ApiError(409, `Finish the consultation with ${patientName(ctx.db, busy.patientId)} first.`)
        appt.status = 'in_consultation'
        appt.startedAt = now
        if (pUser) notify(ctx, pUser, 'queue', 'The doctor is ready for you', appt.type === 'video' ? `${dName} is starting your video consultation. Join from your appointments page.` : `Please go to room ${ctx.db.doctors.find((d) => d.id === appt.doctorId)?.room} (${dName}).`, '/patient/appointments')
        audit(ctx, 'Started consultation', 'Appointment', `${appt.code}: ${pName}`, appt.id)
        break
      }
      case 'cancelled': {
        appt.status = 'cancelled'
        appt.cancelledAt = now
        appt.cancelReason = reason?.trim() || 'Cancelled'
        if (user.role !== 'patient' && pUser) notify(ctx, pUser, 'appointment', 'Appointment cancelled', `Your appointment ${appt.code} with ${dName} on ${appt.date} was cancelled. ${appt.cancelReason}`, '/patient/appointments')
        if (user.role !== 'doctor' && dUser) notify(ctx, dUser, 'appointment', 'Appointment cancelled', `${pName} (${appt.date}, ${formatTime(appt.time)}) was cancelled.`, '/doctor/appointments')
        audit(ctx, 'Cancelled appointment', 'Appointment', `${appt.code}: ${appt.cancelReason}`, appt.id)
        break
      }
      case 'no_show': {
        if (!isStaff(user.role)) throw new ApiError(403, 'Only clinic staff can mark a no-show.')
        appt.status = 'no_show'
        audit(ctx, 'Marked no-show', 'Appointment', `${appt.code}: ${pName}`, appt.id)
        break
      }
      default:
        throw new ApiError(400, 'That status change is not allowed.')
    }
    changed(ctx, appt)
    return popAppointment(ctx.db, appt)
  })

  api.patch('/appointments/:id/reschedule', (ctx) => {
    const appt = loadForUser(ctx, ctx.params.id)
    if (ctx.me().role === 'doctor') throw new ApiError(403, 'Ask reception to reschedule.')
    if (appt.status !== 'confirmed') throw new ApiError(400, 'Only upcoming confirmed appointments can be rescheduled.')
    const { date, time } = ctx.body as { date: string; time: string }
    requireFields(ctx.body, ['date', 'time'])
    const doctor = findOr404(ctx.db.doctors, appt.doctorId, 'Doctor')
    assertSlotFree(ctx.db, doctor, date, time, appt.id)
    const old = `${appt.date} ${formatTime(appt.time)}`
    appt.date = date
    appt.time = time
    const when = `${date} at ${formatTime(time)}`
    const pUser = patientUserId(ctx, appt.patientId)
    const dUser = doctorUserId(ctx, appt.doctorId)
    if (pUser) notify(ctx, pUser, 'appointment', 'Appointment rescheduled', `${appt.code} moved from ${old} to ${when}.`, '/patient/appointments')
    if (dUser) notify(ctx, dUser, 'appointment', 'Appointment rescheduled', `${patientName(ctx.db, appt.patientId)} moved to ${when}.`, '/doctor/appointments')
    audit(ctx, 'Rescheduled appointment', 'Appointment', `${appt.code}: ${old} to ${when}`, appt.id)
    changed(ctx, appt)
    return popAppointment(ctx.db, appt)
  }, { roles: ['patient', 'receptionist', 'admin'] })

  /** The doctor finishes a visit: notes, vitals, prescription, lab orders and the bill in one step */
  api.post('/appointments/:id/complete', (ctx) => {
    const appt = loadForUser(ctx, ctx.params.id)
    const doctor = myDoctor(ctx)
    if (!['checked_in', 'in_consultation', 'confirmed'].includes(appt.status)) throw new ApiError(400, `This appointment is ${appt.status}.`)
    const body = ctx.body as {
      vitals?: Partial<Vitals>
      chiefComplaint?: string
      symptoms?: string[]
      diagnosis: string
      notes?: string
      medicines?: Medicine[]
      advice?: string
      followUpDate?: string
      labTestIds?: string[]
      labPriority?: LabOrder['priority']
    }
    if (!body.diagnosis?.trim()) throw new ApiError(400, 'Enter a diagnosis before completing the visit.')
    const now = new Date().toISOString()
    const db = ctx.db

    let vitalsId: string | undefined
    const v = body.vitals ?? {}
    if (Object.values(v).some((x) => x !== undefined && x !== null && String(x) !== '')) {
      const vit: Vitals = { id: uid('v_'), patientId: appt.patientId, recordedAt: now, recordedBy: ctx.me().id, source: 'clinic' }
      for (const key of ['bpSystolic', 'bpDiastolic', 'pulse', 'temperature', 'spo2', 'weightKg', 'heightCm', 'bloodSugar'] as const) {
        if (v[key] !== undefined && String(v[key]) !== '') vit[key] = Number(v[key])
      }
      db.vitals.push(vit)
      vitalsId = vit.id
    }

    const medicines = (body.medicines ?? []).filter((m) => m.name?.trim())
    let prescription: Prescription | undefined
    if (medicines.length || body.advice?.trim()) {
      prescription = {
        id: uid('rx_'),
        code: nextCode(db, 'RX'),
        patientId: appt.patientId,
        doctorId: doctor.id,
        appointmentId: appt.id,
        diagnosis: body.diagnosis.trim(),
        medicines,
        advice: body.advice?.trim() ?? '',
        followUpDate: body.followUpDate || undefined,
        source: 'digital',
        createdAt: now,
      }
      db.prescriptions.push(prescription)
    }

    const labOrders: LabOrder[] = []
    for (const testId of body.labTestIds ?? []) {
      const test = findOr404(db.labTests, testId, 'Lab test')
      const order: LabOrder = {
        id: uid('lo_'),
        code: nextCode(db, 'LAB'),
        patientId: appt.patientId,
        doctorId: doctor.id,
        appointmentId: appt.id,
        testId: test.id,
        status: 'ordered',
        priority: body.labPriority ?? 'routine',
        notes: body.diagnosis.trim(),
        orderedAt: now,
      }
      db.labOrders.push(order)
      labOrders.push(order)
    }

    const consultation: Consultation = {
      id: uid('c_'),
      appointmentId: appt.id,
      patientId: appt.patientId,
      doctorId: doctor.id,
      date: appt.date,
      chiefComplaint: body.chiefComplaint?.trim() || appt.reason,
      symptoms: body.symptoms ?? [],
      diagnosis: body.diagnosis.trim(),
      notes: body.notes?.trim() ?? '',
      vitalsId,
      prescriptionId: prescription?.id,
      labOrderIds: labOrders.map((o) => o.id),
      followUpDate: body.followUpDate || undefined,
      createdAt: now,
    }
    db.consultations.push(consultation)

    const items: Invoice['items'] = [{ description: `Consultation: ${doctorName(db, doctor.id)}`, category: 'consultation', quantity: 1, unitPrice: doctor.fee }]
    for (const o of labOrders) {
      const t = db.labTests.find((x) => x.id === o.testId)!
      items.push({ description: t.name, category: 'lab', quantity: 1, unitPrice: t.price })
    }
    const subtotal = items.reduce((s, i) => s + i.quantity * i.unitPrice, 0)
    const taxPercent = db.settings.taxPercent
    const tax = Math.round((subtotal * taxPercent) / 100)
    const invoice: Invoice = {
      id: uid('inv_'),
      code: nextCode(db, 'INV'),
      patientId: appt.patientId,
      appointmentId: appt.id,
      items,
      subtotal,
      discount: 0,
      taxPercent,
      tax,
      total: subtotal + tax,
      status: 'unpaid',
      createdAt: now,
      createdBy: ctx.me().id,
    }
    db.invoices.push(invoice)

    appt.status = 'completed'
    appt.completedAt = now
    appt.startedAt = appt.startedAt ?? now
    appt.consultationId = consultation.id
    appt.prescriptionId = prescription?.id
    appt.invoiceId = invoice.id

    const pName = patientName(db, appt.patientId)
    const dName = doctorName(db, doctor.id)
    const pUser = patientUserId(ctx, appt.patientId)
    if (pUser) {
      if (prescription) notify(ctx, pUser, 'prescription', 'Prescription ready', `${dName} added prescription ${prescription.code}. You can download it as a PDF.`, '/patient/prescriptions')
      if (labOrders.length) notify(ctx, pUser, 'lab', 'Lab tests ordered', `${labOrders.length} test(s) ordered. Please visit the lab counter for sample collection.`, '/patient/lab-reports')
      notify(ctx, pUser, 'billing', 'Bill generated', `Invoice ${invoice.code} for ₹${invoice.total.toLocaleString('en-IN')}. Pay at the counter or online.`, '/patient/bills')
    }
    if (labOrders.length) {
      const names = labOrders.map((o) => db.labTests.find((t) => t.id === o.testId)?.name).join(', ')
      notifyRole(ctx, 'lab', 'lab', body.labPriority === 'urgent' ? 'Urgent tests ordered' : 'New tests ordered', `${names} for ${pName}, by ${dName}.`, '/lab/orders')
      ctx.emit('lab:changed', {})
    }
    notifyRole(ctx, 'receptionist', 'billing', 'Bill ready to collect', `${pName}: ${invoice.code}, ₹${invoice.total.toLocaleString('en-IN')}.`, '/reception/billing')
    ctx.emit('invoices:changed', {})
    ctx.emit('records:changed', { patientId: appt.patientId })
    audit(ctx, 'Completed consultation', 'Appointment', `${appt.code}: ${pName}, diagnosis "${consultation.diagnosis}"`, appt.id)
    changed(ctx, appt)

    return {
      appointment: popAppointment(db, appt),
      consultation: popConsultation(db, consultation),
      prescription: prescription && popPrescription(db, prescription),
      labOrders: labOrders.map((o) => popLabOrder(db, o)),
      invoice: popInvoice(db, invoice),
    }
  }, { roles: ['doctor'] })

  api.post('/appointments/:id/rating', (ctx) => {
    const appt = loadForUser(ctx, ctx.params.id)
    if (appt.status !== 'completed') throw new ApiError(400, 'You can rate a visit after it is completed.')
    if (appt.rating) throw new ApiError(400, 'You have already rated this visit.')
    const stars = Math.round(Number(ctx.body.stars))
    if (!(stars >= 1 && stars <= 5)) throw new ApiError(400, 'Choose 1 to 5 stars.')
    appt.rating = { stars, comment: String(ctx.body.comment ?? '').trim(), createdAt: new Date().toISOString() }
    const doctor = findOr404(ctx.db.doctors, appt.doctorId, 'Doctor')
    const rated = ctx.db.appointments.filter((a) => a.doctorId === doctor.id && a.rating)
    doctor.ratingCount = rated.length
    doctor.rating = Math.round((rated.reduce((s, a) => s + a.rating!.stars, 0) / rated.length) * 10) / 10
    const dUser = doctorUserId(ctx, doctor.id)
    if (dUser) notify(ctx, dUser, 'system', 'New patient review', `${'★'.repeat(stars)}${appt.rating.comment ? `: "${appt.rating.comment}"` : ''}`, '/doctor')
    audit(ctx, 'Rated visit', 'Appointment', `${appt.code}: ${stars} stars`, appt.id)
    return popAppointment(ctx.db, appt)
  }, { roles: ['patient'] })

  /** Live queue. Public for the waiting-room TV screen, with names masked. */
  api.get('/queue', (ctx) => {
    const date = ctx.query.date || todayStr()
    const mask = !isStaff(ctx.user?.role)
    return buildQueue(ctx, date, mask)
  }, { public: true })
}
