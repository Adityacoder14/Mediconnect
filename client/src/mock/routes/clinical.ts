import type { DoseSlot, Medicine, Prescription, PrescriptionVerification, Vitals } from '@/types'
import { uid } from '@/utils/id'
import {
  audit,
  doctorName,
  findOr404,
  myDoctor,
  myPatient,
  nextCode,
  notify,
  patientName,
  popConsultation,
  popPrescription,
  requireFields,
} from '../helpers'
import { api, ApiError, type Ctx } from '../router'

const VITAL_KEYS = ['bpSystolic', 'bpDiastolic', 'pulse', 'temperature', 'spo2', 'weightKg', 'heightCm', 'bloodSugar'] as const

function scopedPatientId(ctx: Ctx, requested?: string): string {
  const user = ctx.me()
  if (user.role === 'patient') return myPatient(ctx).id
  if (!requested) throw new ApiError(400, 'Choose a patient.')
  return findOr404(ctx.db.patients, requested, 'Patient').id
}

function canSeePrescription(ctx: Ctx, rx: Prescription): void {
  const user = ctx.me()
  if (user.role === 'patient' && rx.patientId !== myPatient(ctx).id) throw new ApiError(403, 'You can only view your own prescriptions.')
  if (user.role === 'receptionist' || user.role === 'lab') throw new ApiError(403, 'Only doctors and the patient can view prescriptions.')
}

export function registerClinicalRoutes(): void {
  // ---------------- Vitals ----------------
  api.get('/vitals', (ctx) => {
    const patientId = scopedPatientId(ctx, ctx.query.patientId)
    return ctx.db.vitals.filter((v) => v.patientId === patientId).sort((a, b) => b.recordedAt.localeCompare(a.recordedAt))
  }, { roles: ['patient', 'doctor', 'receptionist', 'admin'] })

  api.post('/vitals', (ctx) => {
    const user = ctx.me()
    const patientId = scopedPatientId(ctx, ctx.body.patientId)
    const vit: Vitals = {
      id: uid('v_'),
      patientId,
      recordedAt: ctx.body.recordedAt || new Date().toISOString(),
      recordedBy: user.id,
      source: user.role === 'patient' ? 'self' : 'clinic',
      notes: ctx.body.notes?.trim() || undefined,
    }
    let any = false
    for (const key of VITAL_KEYS) {
      const val = ctx.body[key]
      if (val !== undefined && val !== null && String(val) !== '') {
        const n = Number(val)
        if (Number.isNaN(n)) throw new ApiError(400, `${key} must be a number.`)
        vit[key] = n
        any = true
      }
    }
    if (!any) throw new ApiError(400, 'Enter at least one reading.')
    if (vit.bpSystolic && vit.bpDiastolic && vit.bpSystolic <= vit.bpDiastolic) throw new ApiError(400, 'Systolic BP should be higher than diastolic BP.')
    ctx.db.vitals.push(vit)
    ctx.emit('records:changed', { patientId })
    return vit
  }, { roles: ['patient', 'doctor', 'receptionist'] })

  api.delete('/vitals/:id', (ctx) => {
    const vit = findOr404(ctx.db.vitals, ctx.params.id, 'Reading')
    if (vit.patientId !== myPatient(ctx).id || vit.source !== 'self') throw new ApiError(403, 'You can only delete readings you added.')
    ctx.db.vitals = ctx.db.vitals.filter((v) => v.id !== vit.id)
    return { ok: true }
  }, { roles: ['patient'] })

  // ---------------- Consultations ----------------
  api.get('/consultations', (ctx) => {
    const patientId = scopedPatientId(ctx, ctx.query.patientId)
    return ctx.db.consultations
      .filter((c) => c.patientId === patientId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((c) => popConsultation(ctx.db, c))
  }, { roles: ['patient', 'doctor', 'admin'] })

  // ---------------- Prescriptions ----------------
  api.get('/prescriptions', (ctx) => {
    const user = ctx.me()
    const { patientId, source, q } = ctx.query
    let list = ctx.db.prescriptions
    if (user.role === 'patient') list = list.filter((r) => r.patientId === myPatient(ctx).id)
    else if (user.role === 'doctor') {
      const me = myDoctor(ctx)
      list = patientId ? list.filter((r) => r.patientId === patientId) : list.filter((r) => r.doctorId === me.id)
    } else if (patientId) list = list.filter((r) => r.patientId === patientId)
    if (source) list = list.filter((r) => r.source === source)
    let populated = list.map((r) => popPrescription(ctx.db, r))
    if (q) {
      const s = q.toLowerCase()
      populated = populated.filter(
        (r) => r.code.toLowerCase().includes(s) || r.diagnosis.toLowerCase().includes(s) || r.patient?.user?.name.toLowerCase().includes(s) || r.medicines.some((m) => m.name.toLowerCase().includes(s)),
      )
    }
    return populated.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  }, { roles: ['patient', 'doctor', 'admin'] })

  api.get('/prescriptions/verify/:code', (ctx) => {
    const rx = ctx.db.prescriptions.find((r) => r.code.toLowerCase() === ctx.params.code.toLowerCase())
    if (!rx) throw new ApiError(404, 'No prescription with this code exists in MediConnect.')
    const doctor = ctx.db.doctors.find((d) => d.id === rx.doctorId)
    const name = patientName(ctx.db, rx.patientId)
    const result: PrescriptionVerification = {
      valid: true,
      code: rx.code,
      issuedAt: rx.createdAt,
      doctorName: doctorName(ctx.db, rx.doctorId),
      doctorQualification: doctor?.qualification ?? '',
      registrationNo: doctor?.registrationNo ?? '',
      patientInitials: name.split(' ').map((p) => p[0]).join('.') + '.',
      diagnosis: rx.diagnosis,
      medicines: rx.medicines.map(({ name: n, dosage, frequency, duration }) => ({ name: n, dosage, frequency, duration })),
      clinicName: ctx.db.settings.clinicName,
    }
    return result
  }, { public: true })

  api.get('/prescriptions/:id', (ctx) => {
    const rx = findOr404(ctx.db.prescriptions, ctx.params.id, 'Prescription')
    canSeePrescription(ctx, rx)
    return popPrescription(ctx.db, rx)
  })

  api.post('/prescriptions', (ctx) => {
    const doctor = myDoctor(ctx)
    const body = ctx.body as { patientId: string; diagnosis: string; medicines: Medicine[]; advice?: string; followUpDate?: string; source?: 'digital' | 'ocr'; originalImage?: string; ocrConfidence?: number; appointmentId?: string }
    requireFields(body, ['patientId', 'diagnosis'])
    const patient = findOr404(ctx.db.patients, body.patientId, 'Patient')
    const medicines = (body.medicines ?? []).filter((m) => m.name?.trim())
    if (!medicines.length) throw new ApiError(400, 'Add at least one medicine.')
    const rx: Prescription = {
      id: uid('rx_'),
      code: nextCode(ctx.db, 'RX'),
      patientId: patient.id,
      doctorId: doctor.id,
      appointmentId: body.appointmentId,
      diagnosis: body.diagnosis.trim(),
      medicines: medicines.map((m) => ({ name: m.name.trim(), dosage: m.dosage?.trim() ?? '', frequency: m.frequency?.trim() ?? '', duration: m.duration?.trim() ?? '', instructions: m.instructions?.trim() ?? '' })),
      advice: body.advice?.trim() ?? '',
      followUpDate: body.followUpDate || undefined,
      source: body.source ?? 'digital',
      originalImage: body.originalImage,
      ocrConfidence: body.ocrConfidence,
      createdAt: new Date().toISOString(),
    }
    ctx.db.prescriptions.push(rx)
    notify(ctx, patient.userId, 'prescription', rx.source === 'ocr' ? 'Prescription digitised' : 'New prescription', `${doctorName(ctx.db, doctor.id)} added prescription ${rx.code}.`, '/patient/prescriptions')
    audit(ctx, rx.source === 'ocr' ? 'Digitised prescription (OCR)' : 'Created prescription', 'Prescription', `${rx.code} for ${patientName(ctx.db, patient.id)}`, rx.id)
    ctx.emit('records:changed', { patientId: patient.id })
    return popPrescription(ctx.db, rx)
  }, { roles: ['doctor'] })

  // ---------------- Medicine schedule ticks ----------------
  api.get('/medicine-intakes', (ctx) => {
    const patient = myPatient(ctx)
    const { from, to } = ctx.query
    return ctx.db.medicineIntakes.filter((m) => m.patientId === patient.id && (!from || m.date >= from) && (!to || m.date <= to))
  }, { roles: ['patient'] })

  api.post('/medicine-intakes/toggle', (ctx) => {
    const patient = myPatient(ctx)
    const { prescriptionId, medicine, date, slot } = ctx.body as { prescriptionId: string; medicine: string; date: string; slot: DoseSlot }
    requireFields(ctx.body, ['prescriptionId', 'medicine', 'date', 'slot'])
    const existing = ctx.db.medicineIntakes.find(
      (m) => m.patientId === patient.id && m.prescriptionId === prescriptionId && m.medicine === medicine && m.date === date && m.slot === slot,
    )
    if (existing) {
      ctx.db.medicineIntakes = ctx.db.medicineIntakes.filter((m) => m.id !== existing.id)
      return { taken: false }
    }
    ctx.db.medicineIntakes.push({ id: uid('mi_'), patientId: patient.id, prescriptionId, medicine, date, slot, takenAt: new Date().toISOString() })
    return { taken: true }
  }, { roles: ['patient'] })
}
