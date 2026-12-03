/**
 * Appointments: booking, check-in, consultation, completing a visit, ratings and the live queue.
 */
import type { Request, Response } from 'express'
import { me } from '../middleware/auth.js'
import {
  Appointment,
  Consultation,
  Counter,
  Doctor,
  Invoice,
  LabOrder,
  LabTest,
  Patient,
  Prescription,
  Settings,
  Vitals,
  out,
  outAll,
} from '../models/index.js'
import { audit, nextCode, nextCodes, notify, notifyRole } from '../services/activity.js'
import { averageRating } from '../services/stats.js'
import {
  doctorInfo,
  isStaff,
  myDoctor,
  myPatient,
  one,
  patientInfo,
  popAppointments,
  popConsultations,
  popInvoices,
  popLabOrders,
  popPrescriptions,
  usersById,
} from '../services/populate.js'
import { assertSlotFree, slotKeyOf } from '../services/slots.js'
import { emitAll } from '../socket/index.js'
import type {
  AiAssessment,
  Appointment as AppointmentT,
  AppointmentStatus,
  AppointmentType,
  Consultation as ConsultationT,
  Doctor as DoctorT,
  DoctorQueue,
  Invoice as InvoiceT,
  LabOrder as LabOrderT,
  LabTest as LabTestT,
  Medicine,
  Prescription as PrescriptionT,
  QueueEntry,
  Vitals as VitalsT,
} from '../shared/types.js'
import { ApiError, requireFields } from '../utils/ApiError.js'
import { formatTime, maskName, nowIso, rupees, todayStr } from '../utils/format.js'
import { randomCode } from '../utils/id.js'

const q = (req: Request, key: string) => (typeof req.query[key] === 'string' ? (req.query[key] as string) : '')

/** Only the people involved (or staff) may touch an appointment */
async function loadForUser(req: Request, id: string) {
  const appt = await Appointment.findById(id)
  if (!appt) throw new ApiError(404, 'Appointment not found.')
  const user = me(req)
  if (user.role === 'patient' && appt.patientId !== (await myPatient(req)).id) throw new ApiError(403, 'This is not your appointment.')
  if (user.role === 'doctor' && appt.doctorId !== (await myDoctor(req)).id) throw new ApiError(403, 'This appointment belongs to another doctor.')
  if (user.role === 'lab') throw new ApiError(403, 'Lab staff cannot manage appointments.')
  return appt
}

/** Tells open screens (dashboards, the waiting-room TV) to refresh */
function changed(appt: { _id: string; doctorId: string; patientId: string; date: string }) {
  emitAll('appointments:changed', { appointmentId: appt._id, doctorId: appt.doctorId, patientId: appt.patientId })
  if (appt.date === todayStr()) emitAll('queue:updated', { doctorId: appt.doctorId })
}

const populated = async (appt: { toObject: () => unknown }) => one(popAppointments, out<AppointmentT>(appt))

// ---------------------------------------------------------------------------

export async function listAppointments(req: Request, res: Response) {
  const user = me(req)
  const filter: Record<string, unknown> = {}
  if (user.role === 'patient') filter.patientId = (await myPatient(req)).id
  else if (user.role === 'doctor') filter.doctorId = (await myDoctor(req)).id
  else if (user.role === 'lab') throw new ApiError(403, 'Lab staff cannot view appointments.')

  if (q(req, 'status')) filter.status = { $in: q(req, 'status').split(',') }
  const date: Record<string, string> = {}
  if (q(req, 'from')) date.$gte = q(req, 'from')
  if (q(req, 'to')) date.$lte = q(req, 'to')
  if (q(req, 'date')) filter.date = q(req, 'date')
  else if (Object.keys(date).length) filter.date = date
  if (q(req, 'doctorId') && user.role !== 'doctor') filter.doctorId = q(req, 'doctorId')
  if (q(req, 'patientId') && user.role !== 'patient') filter.patientId = q(req, 'patientId')

  const dir = q(req, 'sort') === 'asc' ? 1 : -1
  const docs = await Appointment.find(filter).sort({ date: dir, time: dir }).lean()
  let list = await popAppointments(outAll<AppointmentT>(docs))
  const search = q(req, 'q').toLowerCase()
  if (search) {
    list = list.filter(
      (a) =>
        a.code.toLowerCase().includes(search) ||
        a.patient?.user?.name.toLowerCase().includes(search) ||
        a.doctor?.user?.name.toLowerCase().includes(search) ||
        a.reason.toLowerCase().includes(search),
    )
  }
  res.json(list)
}

export async function getAppointment(req: Request, res: Response) {
  res.json(await populated(await loadForUser(req, String(req.params.id))))
}

export async function bookAppointment(req: Request, res: Response) {
  const user = me(req)
  const body = req.body as { doctorId: string; date: string; time: string; type?: AppointmentType; reason?: string; patientId?: string; aiAssessment?: AiAssessment }
  requireFields(body, ['doctorId', 'date', 'time'])

  let patientId: string
  if (user.role === 'patient') patientId = (await myPatient(req)).id
  else {
    if (!body.patientId) throw new ApiError(400, 'Choose a patient.')
    if (!(await Patient.exists({ _id: body.patientId }))) throw new ApiError(404, 'Patient not found.')
    patientId = body.patientId
  }

  const doctorDoc = await Doctor.findById(body.doctorId).lean()
  if (!doctorDoc) throw new ApiError(404, 'Doctor not found.')
  const doctor = out<DoctorT>(doctorDoc)
  await assertSlotFree(doctor, body.date, body.time)
  const clash = await Appointment.exists({ patientId, date: body.date, time: body.time, status: { $ne: 'cancelled' } })
  if (clash) throw new ApiError(409, 'This patient already has an appointment at that time.')

  const type: AppointmentType = body.type === 'video' && doctor.videoConsult ? 'video' : 'in_person'
  const code = await nextCode('APT')
  // The unique slotKey index is the final guard against two people booking the same slot at once
  const appt = await Appointment.create({
    code,
    patientId,
    doctorId: doctor.id,
    date: body.date,
    time: body.time,
    type,
    status: 'confirmed',
    reason: body.reason?.trim() || 'General consultation',
    aiAssessment: body.aiAssessment,
    bookedBy: user.id,
    meetingLink: type === 'video' ? `https://meet.jit.si/MediConnect-${code}-${randomCode(6)}` : undefined,
    slotKey: slotKeyOf(doctor.id, body.date, body.time),
  })

  const [p, d] = await Promise.all([patientInfo(patientId), doctorInfo(doctor.id)])
  const when = `${appt.date} at ${formatTime(appt.time)}`
  await Promise.all([
    notify(p.userId, 'appointment', 'Appointment confirmed', `${d.name}, ${when}${type === 'video' ? ' (video consultation)' : ''}. Booking ID ${appt.code}.`, '/patient/appointments'),
    notify(d.userId, 'appointment', 'New appointment', `${p.name} booked ${when}${appt.aiAssessment ? ' with an AI pre-assessment' : ''}.`, '/doctor/appointments'),
    audit(req, 'Booked appointment', 'Appointment', `${appt.code}: ${p.name} with ${d.name} on ${when}`, appt._id),
  ])
  changed(appt)
  res.status(201).json(await populated(appt))
}

export async function updateStatus(req: Request, res: Response) {
  const user = me(req)
  const appt = await loadForUser(req, String(req.params.id))
  const { status, reason } = req.body as { status: AppointmentStatus; reason?: string }
  if (appt.status === 'completed' || appt.status === 'cancelled') throw new ApiError(400, `This appointment is already ${appt.status}.`)

  const [p, d] = await Promise.all([patientInfo(appt.patientId), doctorInfo(appt.doctorId)])
  const now = nowIso()

  switch (status) {
    case 'checked_in': {
      if (!['receptionist', 'admin', 'doctor'].includes(user.role)) throw new ApiError(403, 'Reception checks patients in.')
      if (appt.status !== 'confirmed') throw new ApiError(400, 'Only confirmed appointments can be checked in.')
      if (appt.date !== todayStr()) throw new ApiError(400, 'Patients can only be checked in on the day of the appointment.')
      // Token numbers: one atomic counter per doctor per day, so two desks never hand out the same token
      const key = `TOKEN|${appt.doctorId}|${appt.date}`
      const existing = await Counter.findById(key).lean()
      if (!existing) {
        const max = await Appointment.findOne({ doctorId: appt.doctorId, date: appt.date, tokenNumber: { $gt: 0 } }).sort({ tokenNumber: -1 }).select('tokenNumber').lean()
        await Counter.updateOne({ _id: key }, { $setOnInsert: { seq: max?.tokenNumber ?? 0 } }, { upsert: true })
      }
      const counter = await Counter.findOneAndUpdate({ _id: key }, { $inc: { seq: 1 } }, { returnDocument: 'after' }).lean()
      appt.tokenNumber = counter!.seq
      appt.status = 'checked_in'
      appt.checkedInAt = now
      await appt.save()
      await Promise.all([
        notify(p.userId, 'queue', 'You are checked in', `Your token number is ${appt.tokenNumber} for ${d.name}. Please wait to be called.`, '/patient/appointments'),
        notify(d.userId, 'queue', 'Patient checked in', `${p.name} checked in. Token ${appt.tokenNumber}.`, '/doctor'),
        audit(req, 'Checked in patient', 'Appointment', `${appt.code}: ${p.name}, token ${appt.tokenNumber}`, appt._id),
      ])
      break
    }
    case 'in_consultation': {
      if (user.role !== 'doctor') throw new ApiError(403, 'Only the doctor can start a consultation.')
      if (appt.status !== 'checked_in' && !(appt.status === 'confirmed' && appt.type === 'video')) {
        throw new ApiError(400, 'Check the patient in at reception first.')
      }
      const busy = await Appointment.findOne({ doctorId: appt.doctorId, status: 'in_consultation', _id: { $ne: appt._id } }).lean()
      if (busy) throw new ApiError(409, `Finish the consultation with ${(await patientInfo(busy.patientId)).name} first.`)
      appt.status = 'in_consultation'
      appt.startedAt = now
      await appt.save()
      await notify(
        p.userId,
        'queue',
        'The doctor is ready for you',
        appt.type === 'video' ? `${d.name} is starting your video consultation. Join from your appointments page.` : `Please go to room ${d.room} (${d.name}).`,
        '/patient/appointments',
      )
      await audit(req, 'Started consultation', 'Appointment', `${appt.code}: ${p.name}`, appt._id)
      break
    }
    case 'cancelled': {
      appt.status = 'cancelled'
      appt.cancelledAt = now
      appt.cancelReason = reason?.trim() || 'Cancelled'
      appt.slotKey = undefined // frees the slot for someone else
      await appt.save()
      await Promise.all([
        user.role !== 'patient' && notify(p.userId, 'appointment', 'Appointment cancelled', `Your appointment ${appt.code} with ${d.name} on ${appt.date} was cancelled. ${appt.cancelReason}`, '/patient/appointments'),
        user.role !== 'doctor' && notify(d.userId, 'appointment', 'Appointment cancelled', `${p.name} (${appt.date}, ${formatTime(appt.time)}) was cancelled.`, '/doctor/appointments'),
        audit(req, 'Cancelled appointment', 'Appointment', `${appt.code}: ${appt.cancelReason}`, appt._id),
      ])
      break
    }
    case 'no_show': {
      if (!isStaff(user.role)) throw new ApiError(403, 'Only clinic staff can mark a no-show.')
      appt.status = 'no_show'
      await appt.save()
      await audit(req, 'Marked no-show', 'Appointment', `${appt.code}: ${p.name}`, appt._id)
      break
    }
    default:
      throw new ApiError(400, 'That status change is not allowed.')
  }
  changed(appt)
  res.json(await populated(appt))
}

export async function reschedule(req: Request, res: Response) {
  const appt = await loadForUser(req, String(req.params.id))
  if (me(req).role === 'doctor') throw new ApiError(403, 'Ask reception to reschedule.')
  if (appt.status !== 'confirmed') throw new ApiError(400, 'Only upcoming confirmed appointments can be rescheduled.')
  const { date, time } = req.body as { date: string; time: string }
  requireFields(req.body, ['date', 'time'])
  const doctorDoc = await Doctor.findById(appt.doctorId).lean()
  if (!doctorDoc) throw new ApiError(404, 'Doctor not found.')
  await assertSlotFree(out<DoctorT>(doctorDoc), date, time, appt._id)

  const old = `${appt.date} ${formatTime(appt.time)}`
  appt.date = date
  appt.time = time
  appt.slotKey = slotKeyOf(appt.doctorId, date, time)
  await appt.save()

  const [p, d] = await Promise.all([patientInfo(appt.patientId), doctorInfo(appt.doctorId)])
  const when = `${date} at ${formatTime(time)}`
  await Promise.all([
    notify(p.userId, 'appointment', 'Appointment rescheduled', `${appt.code} moved from ${old} to ${when}.`, '/patient/appointments'),
    notify(d.userId, 'appointment', 'Appointment rescheduled', `${p.name} moved to ${when}.`, '/doctor/appointments'),
    audit(req, 'Rescheduled appointment', 'Appointment', `${appt.code}: ${old} to ${when}`, appt._id),
  ])
  emitAll('queue:updated', { doctorId: appt.doctorId })
  changed(appt)
  res.json(await populated(appt))
}

/** The doctor finishes a visit: notes, vitals, prescription, lab orders and the bill in one step */
export async function completeVisit(req: Request, res: Response) {
  const appt = await loadForUser(req, String(req.params.id))
  const doctor = await myDoctor(req)
  const user = me(req)
  if (!['checked_in', 'in_consultation', 'confirmed'].includes(appt.status)) throw new ApiError(400, `This appointment is ${appt.status}.`)
  const body = req.body as {
    vitals?: Partial<VitalsT>
    chiefComplaint?: string
    symptoms?: string[]
    diagnosis: string
    notes?: string
    medicines?: Medicine[]
    advice?: string
    followUpDate?: string
    labTestIds?: string[]
    labPriority?: LabOrderT['priority']
  }
  if (!body.diagnosis?.trim()) throw new ApiError(400, 'Enter a diagnosis before completing the visit.')
  const diagnosis = body.diagnosis.trim()
  const now = nowIso()

  // Check everything that can fail before writing anything
  const [testDocs, settings, d] = await Promise.all([
    LabTest.find({ _id: { $in: body.labTestIds ?? [] } }).lean(),
    Settings.findById('clinic').lean(),
    doctorInfo(doctor.id),
  ])
  const tests = outAll<LabTestT>(testDocs)
  if (tests.length !== new Set(body.labTestIds ?? []).size) throw new ApiError(404, 'Lab test not found.')

  const vitalKeys = ['bpSystolic', 'bpDiastolic', 'pulse', 'temperature', 'spo2', 'weightKg', 'heightCm', 'bloodSugar'] as const
  const v = body.vitals ?? {}
  const readings: Record<string, number> = {}
  for (const key of vitalKeys) if (v[key] !== undefined && v[key] !== null && String(v[key]) !== '') readings[key] = Number(v[key])
  const medicines = (body.medicines ?? []).filter((m) => m.name?.trim())

  // 1-3. Vitals, prescription and lab orders do not depend on each other, so they are saved in parallel
  const [vitals, rx, orderDocs] = await Promise.all([
    Object.keys(readings).length
      ? Vitals.create({ patientId: appt.patientId, recordedAt: now, recordedBy: user.id, source: 'clinic', ...readings })
      : null,
    medicines.length || body.advice?.trim()
      ? nextCode('RX').then((code) =>
          Prescription.create({
            code,
            patientId: appt.patientId,
            doctorId: doctor.id,
            appointmentId: appt._id,
            diagnosis,
            medicines,
            advice: body.advice?.trim() ?? '',
            followUpDate: body.followUpDate || undefined,
            source: 'digital',
            createdAt: now,
          }),
        )
      : null,
    nextCodes('LAB', tests.length).then((codes) =>
      Promise.all(
        tests.map((test, i) =>
          LabOrder.create({
            code: codes[i],
            patientId: appt.patientId,
            doctorId: doctor.id,
            appointmentId: appt._id,
            testId: test.id,
            status: 'ordered',
            priority: body.labPriority ?? 'routine',
            notes: diagnosis,
            orderedAt: now,
          }),
        ),
      ),
    ),
  ])
  const prescription = rx ? out<PrescriptionT>(rx) : undefined
  const labOrders = orderDocs.map((o) => out<LabOrderT>(o))

  // 4. Bill: consultation fee + ordered tests
  const items: InvoiceT['items'] = [{ description: `Consultation: ${d.name}`, category: 'consultation', quantity: 1, unitPrice: doctor.fee }]
  for (const t of tests) items.push({ description: t.name, category: 'lab', quantity: 1, unitPrice: t.price })
  const subtotal = items.reduce((sum, i) => sum + i.quantity * i.unitPrice, 0)
  const taxPercent = settings?.taxPercent ?? 0
  const tax = Math.round((subtotal * taxPercent) / 100)

  // 5. Consultation note (the EMR entry) and the invoice
  const [consultation, invoice] = await Promise.all([
    Consultation.create({
      appointmentId: appt._id,
      patientId: appt.patientId,
      doctorId: doctor.id,
      date: appt.date,
      chiefComplaint: body.chiefComplaint?.trim() || appt.reason,
      symptoms: body.symptoms ?? [],
      diagnosis,
      notes: body.notes?.trim() ?? '',
      vitalsId: vitals?._id,
      prescriptionId: prescription?.id,
      labOrderIds: labOrders.map((o) => o.id),
      followUpDate: body.followUpDate || undefined,
      createdAt: now,
    }),
    nextCode('INV').then((code) =>
      Invoice.create({
        code,
        patientId: appt.patientId,
        appointmentId: appt._id,
        items,
        subtotal,
        discount: 0,
        taxPercent,
        tax,
        total: subtotal + tax,
        status: 'unpaid',
        createdAt: now,
        createdBy: user.id,
      }),
    ),
  ])

  appt.status = 'completed'
  appt.completedAt = now
  appt.startedAt = appt.startedAt ?? now
  appt.consultationId = consultation._id
  appt.prescriptionId = prescription?.id
  appt.invoiceId = invoice._id
  await appt.save()

  // 6. Tell everyone involved (notifications are saved and pushed live with Socket.IO)
  const p = await patientInfo(appt.patientId)
  await Promise.all([
    prescription && notify(p.userId, 'prescription', 'Prescription ready', `${d.name} added prescription ${prescription.code}. You can download it as a PDF.`, '/patient/prescriptions'),
    labOrders.length && notify(p.userId, 'lab', 'Lab tests ordered', `${labOrders.length} test(s) ordered. Please visit the lab counter for sample collection.`, '/patient/lab-reports'),
    notify(p.userId, 'billing', 'Bill generated', `Invoice ${invoice.code} for ${rupees(invoice.total)}. Pay at the counter or online.`, '/patient/bills'),
  ])
  if (labOrders.length) {
    const names = tests.map((t) => t.name).join(', ')
    await notifyRole('lab', 'lab', body.labPriority === 'urgent' ? 'Urgent tests ordered' : 'New tests ordered', `${names} for ${p.name}, by ${d.name}.`, '/lab/orders')
    emitAll('lab:changed', {})
  }
  await notifyRole('receptionist', 'billing', 'Bill ready to collect', `${p.name}: ${invoice.code}, ${rupees(invoice.total)}.`, '/reception/billing')
  emitAll('invoices:changed', {})
  emitAll('records:changed', { patientId: appt.patientId })
  await audit(req, 'Completed consultation', 'Appointment', `${appt.code}: ${p.name}, diagnosis "${diagnosis}"`, appt._id)
  changed(appt)

  const [apptOut, consultationOut, prescriptionOut, labOrdersOut, invoiceOut] = await Promise.all([
    populated(appt),
    one(popConsultations, out<ConsultationT>(consultation)),
    prescription ? one(popPrescriptions, prescription) : undefined,
    popLabOrders(labOrders),
    one(popInvoices, out<InvoiceT>(invoice)),
  ])
  res.status(201).json({ appointment: apptOut, consultation: consultationOut, prescription: prescriptionOut, labOrders: labOrdersOut, invoice: invoiceOut })
}

export async function rateVisit(req: Request, res: Response) {
  const appt = await loadForUser(req, String(req.params.id))
  if (appt.status !== 'completed') throw new ApiError(400, 'You can rate a visit after it is completed.')
  if (appt.rating?.stars) throw new ApiError(400, 'You have already rated this visit.')
  const stars = Math.round(Number(req.body.stars))
  if (!(stars >= 1 && stars <= 5)) throw new ApiError(400, 'Choose 1 to 5 stars.')
  const comment = String(req.body.comment ?? '').trim()
  appt.set('rating', { stars, comment, createdAt: nowIso() })
  await appt.save()

  // Recalculate the doctor's average with an aggregation
  const { avg, count } = await averageRating({ doctorId: appt.doctorId })
  await Doctor.updateOne({ _id: appt.doctorId }, { $set: { rating: avg, ratingCount: count } })

  const d = await doctorInfo(appt.doctorId)
  await Promise.all([
    notify(d.userId, 'system', 'New patient review', `${'★'.repeat(stars)}${comment ? `: "${comment}"` : ''}`, '/doctor'),
    audit(req, 'Rated visit', 'Appointment', `${appt.code}: ${stars} stars`, appt._id),
  ])
  emitAll('doctors:changed', { doctorId: appt.doctorId })
  res.status(201).json(await populated(appt))
}

/** Live queue. Public for the waiting-room TV screen, with names masked. */
export async function queue(req: Request, res: Response) {
  const date = q(req, 'date') || todayStr()
  const mask = !isStaff(req.user?.role)
  const todays = outAll<AppointmentT>(await Appointment.find({ date }).lean())
  const doctorIds = [...new Set(todays.map((a) => a.doctorId))]
  const [doctors, patients] = await Promise.all([
    Doctor.find({ _id: { $in: doctorIds } }).lean(),
    Patient.find({ _id: { $in: [...new Set(todays.map((a) => a.patientId))] } }).select('userId').lean(),
  ])
  const users = await usersById([...doctors.map((d) => d.userId), ...patients.map((p) => p.userId)])
  const patientName = new Map(patients.map((p) => [p._id, users.get(p.userId)?.name ?? 'Patient']))

  const result: DoctorQueue[] = doctors
    .map((doctor) => {
      const list = todays.filter((a) => a.doctorId === doctor._id)
      const toEntry = (a: AppointmentT): QueueEntry => {
        const name = patientName.get(a.patientId) ?? 'Patient'
        return { appointmentId: a.id, token: a.tokenNumber ?? 0, patientName: mask ? maskName(name) : name, checkedInAt: a.checkedInAt, status: a.status, type: a.type }
      }
      const serving = list.find((a) => a.status === 'in_consultation')
      return {
        doctorId: doctor._id,
        doctorName: users.get(doctor.userId)?.name ?? 'Doctor',
        specialization: doctor.specialization,
        room: doctor.room,
        nowServing: serving ? toEntry(serving) : null,
        waiting: list
          .filter((a) => a.status === 'checked_in')
          .sort((a, b) => (a.tokenNumber ?? 0) - (b.tokenNumber ?? 0))
          .map(toEntry),
        completedCount: list.filter((a) => a.status === 'completed').length,
      }
    })
    .filter((x) => x.nowServing || x.waiting.length || x.completedCount)
    .sort((a, b) => a.doctorName.localeCompare(b.doctorName))
  res.json(result)
}
