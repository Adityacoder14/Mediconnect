/**
 * Electronic medical records: vitals, consultation notes, prescriptions and the medicine schedule.
 */
import type { Request, Response } from 'express'
import { me } from '../middleware/auth.js'
import { Consultation, Doctor, MedicineIntake, Patient, Prescription, Settings, Vitals, out, outAll } from '../models/index.js'
import { audit, nextCode, notify } from '../services/activity.js'
import { doctorInfo, myDoctor, myPatient, one, patientInfo, popConsultations, popPrescriptions } from '../services/populate.js'
import { emitAll } from '../socket/index.js'
import type {
  Consultation as ConsultationT,
  DoseSlot,
  MedicineIntake as MedicineIntakeT,
  Medicine,
  Prescription as PrescriptionT,
  PrescriptionVerification,
  Vitals as VitalsT,
} from '../shared/types.js'
import { ApiError, requireFields } from '../utils/ApiError.js'

const VITAL_KEYS = ['bpSystolic', 'bpDiastolic', 'pulse', 'temperature', 'spo2', 'weightKg', 'heightCm', 'bloodSugar'] as const
const q = (req: Request, key: string) => (typeof req.query[key] === 'string' ? (req.query[key] as string) : '')

/** Patients always get their own records; staff must say which patient */
async function scopedPatientId(req: Request, requested?: string): Promise<string> {
  if (me(req).role === 'patient') return (await myPatient(req)).id
  if (!requested) throw new ApiError(400, 'Choose a patient.')
  if (!(await Patient.exists({ _id: requested }))) throw new ApiError(404, 'Patient not found.')
  return requested
}

// =========================== Vitals ===========================

export async function listVitals(req: Request, res: Response) {
  const patientId = await scopedPatientId(req, q(req, 'patientId'))
  res.json(outAll<VitalsT>(await Vitals.find({ patientId }).sort({ recordedAt: -1 }).lean()))
}

export async function addVitals(req: Request, res: Response) {
  const user = me(req)
  const patientId = await scopedPatientId(req, req.body.patientId)
  const readings: Record<string, number> = {}
  for (const key of VITAL_KEYS) {
    const val = req.body[key]
    if (val !== undefined && val !== null && String(val) !== '') {
      const n = Number(val)
      if (Number.isNaN(n)) throw new ApiError(400, `${key} must be a number.`)
      readings[key] = n
    }
  }
  if (!Object.keys(readings).length) throw new ApiError(400, 'Enter at least one reading.')
  if (readings.bpSystolic && readings.bpDiastolic && readings.bpSystolic <= readings.bpDiastolic) {
    throw new ApiError(400, 'Systolic BP should be higher than diastolic BP.')
  }
  const vit = await Vitals.create({
    patientId,
    recordedAt: req.body.recordedAt || new Date().toISOString(),
    recordedBy: user.id,
    source: user.role === 'patient' ? 'self' : 'clinic',
    notes: req.body.notes?.trim() || undefined,
    ...readings,
  })
  emitAll('records:changed', { patientId })
  res.status(201).json(out<VitalsT>(vit))
}

export async function deleteVitals(req: Request, res: Response) {
  const vit = await Vitals.findById(req.params.id).lean()
  if (!vit) throw new ApiError(404, 'Reading not found.')
  if (vit.patientId !== (await myPatient(req)).id || vit.source !== 'self') throw new ApiError(403, 'You can only delete readings you added.')
  await Vitals.deleteOne({ _id: vit._id })
  res.json({ ok: true })
}

// =========================== Consultations ===========================

export async function listConsultations(req: Request, res: Response) {
  const patientId = await scopedPatientId(req, q(req, 'patientId'))
  const docs = await Consultation.find({ patientId }).sort({ createdAt: -1 }).lean()
  res.json(await popConsultations(outAll<ConsultationT>(docs)))
}

// =========================== Prescriptions ===========================

export async function listPrescriptions(req: Request, res: Response) {
  const user = me(req)
  const filter: Record<string, unknown> = {}
  if (user.role === 'patient') filter.patientId = (await myPatient(req)).id
  else if (user.role === 'doctor') {
    if (q(req, 'patientId')) filter.patientId = q(req, 'patientId')
    else filter.doctorId = (await myDoctor(req)).id
  } else if (q(req, 'patientId')) filter.patientId = q(req, 'patientId')
  if (q(req, 'source')) filter.source = q(req, 'source')

  let list = await popPrescriptions(outAll<PrescriptionT>(await Prescription.find(filter).sort({ createdAt: -1 }).lean()))
  const s = q(req, 'q').toLowerCase()
  if (s) {
    list = list.filter(
      (r) =>
        r.code.toLowerCase().includes(s) ||
        r.diagnosis.toLowerCase().includes(s) ||
        r.patient?.user?.name.toLowerCase().includes(s) ||
        r.medicines.some((m) => m.name.toLowerCase().includes(s)),
    )
  }
  res.json(list)
}

/** Public: a pharmacist scans the QR code on the PDF to check the prescription is genuine */
export async function verifyPrescription(req: Request, res: Response) {
  const code = String(req.params.code).trim()
  const rx = await Prescription.findOne({ code: new RegExp(`^${code.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }).lean()
  if (!rx) throw new ApiError(404, 'No prescription with this code exists in MediConnect.')
  const [doctor, p, d, settings] = await Promise.all([
    Doctor.findById(rx.doctorId).lean(),
    patientInfo(rx.patientId),
    doctorInfo(rx.doctorId),
    Settings.findById('clinic').lean(),
  ])
  const result: PrescriptionVerification = {
    valid: true,
    code: rx.code,
    issuedAt: rx.createdAt,
    doctorName: d.name,
    doctorQualification: doctor?.qualification ?? '',
    registrationNo: doctor?.registrationNo ?? '',
    patientInitials: p.name.split(' ').map((part) => part[0]).join('.') + '.',
    diagnosis: rx.diagnosis,
    medicines: rx.medicines.map(({ name, dosage, frequency, duration }) => ({ name, dosage, frequency, duration })),
    clinicName: settings?.clinicName ?? 'MediConnect Clinic',
  }
  res.json(result)
}

export async function getPrescription(req: Request, res: Response) {
  const rx = await Prescription.findById(req.params.id).lean()
  if (!rx) throw new ApiError(404, 'Prescription not found.')
  const user = me(req)
  if (user.role === 'patient' && rx.patientId !== (await myPatient(req)).id) throw new ApiError(403, 'You can only view your own prescriptions.')
  if (user.role === 'receptionist' || user.role === 'lab') throw new ApiError(403, 'Only doctors and the patient can view prescriptions.')
  res.json(await one(popPrescriptions, out<PrescriptionT>(rx)))
}

export async function createPrescription(req: Request, res: Response) {
  const doctor = await myDoctor(req)
  const body = req.body as {
    patientId: string
    diagnosis: string
    medicines: Medicine[]
    advice?: string
    followUpDate?: string
    source?: 'digital' | 'ocr'
    originalImage?: string
    ocrConfidence?: number
    appointmentId?: string
  }
  requireFields(body, ['patientId', 'diagnosis'])
  const patient = await Patient.findById(body.patientId).lean()
  if (!patient) throw new ApiError(404, 'Patient not found.')
  const medicines = (body.medicines ?? []).filter((m) => m.name?.trim())
  if (!medicines.length) throw new ApiError(400, 'Add at least one medicine.')

  const rx = await Prescription.create({
    code: await nextCode('RX'),
    patientId: patient._id,
    doctorId: doctor.id,
    appointmentId: body.appointmentId,
    diagnosis: body.diagnosis.trim(),
    medicines: medicines.map((m) => ({
      name: m.name.trim(),
      dosage: m.dosage?.trim() ?? '',
      frequency: m.frequency?.trim() ?? '',
      duration: m.duration?.trim() ?? '',
      instructions: m.instructions?.trim() ?? '',
    })),
    advice: body.advice?.trim() ?? '',
    followUpDate: body.followUpDate || undefined,
    source: body.source === 'ocr' ? 'ocr' : 'digital',
    originalImage: body.originalImage,
    ocrConfidence: body.ocrConfidence,
  })
  const [p, d] = await Promise.all([patientInfo(patient._id), doctorInfo(doctor.id)])
  await Promise.all([
    notify(patient.userId, 'prescription', rx.source === 'ocr' ? 'Prescription digitised' : 'New prescription', `${d.name} added prescription ${rx.code}.`, '/patient/prescriptions'),
    audit(req, rx.source === 'ocr' ? 'Digitised prescription (OCR)' : 'Created prescription', 'Prescription', `${rx.code} for ${p.name}`, rx._id),
  ])
  emitAll('records:changed', { patientId: patient._id })
  res.status(201).json(await one(popPrescriptions, out<PrescriptionT>(rx)))
}

// =========================== Medicine schedule ===========================

export async function listIntakes(req: Request, res: Response) {
  const patient = await myPatient(req)
  const filter: Record<string, unknown> = { patientId: patient.id }
  const date: Record<string, string> = {}
  if (q(req, 'from')) date.$gte = q(req, 'from')
  if (q(req, 'to')) date.$lte = q(req, 'to')
  if (Object.keys(date).length) filter.date = date
  res.json(outAll<MedicineIntakeT>(await MedicineIntake.find(filter).lean()))
}

export async function toggleIntake(req: Request, res: Response) {
  const patient = await myPatient(req)
  const { prescriptionId, medicine, date, slot } = req.body as { prescriptionId: string; medicine: string; date: string; slot: DoseSlot }
  requireFields(req.body, ['prescriptionId', 'medicine', 'date', 'slot'])
  const removed = await MedicineIntake.findOneAndDelete({ patientId: patient.id, prescriptionId, medicine, date, slot })
  if (removed) return res.json({ taken: false })
  await MedicineIntake.create({ patientId: patient.id, prescriptionId, medicine, date, slot, takenAt: new Date().toISOString() })
  res.status(201).json({ taken: true })
}
