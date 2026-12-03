import type { Consultation, DoseSlot, Medicine, MedicineIntake, Prescription, PrescriptionVerification, Vitals } from '@/types'
import { http } from './http'

export interface NewPrescription {
  patientId: string
  diagnosis: string
  medicines: Medicine[]
  advice: string
  followUpDate?: string
  source: 'digital' | 'ocr'
  originalImage?: string
  ocrConfidence?: number
}

export const vitalsService = {
  list: (patientId?: string) => http.get<Vitals[]>('/vitals', { params: { patientId } }).then((r) => r.data),
  add: (data: Partial<Vitals>) => http.post<Vitals>('/vitals', data).then((r) => r.data),
  remove: (id: string) => http.delete(`/vitals/${id}`).then((r) => r.data),
}

export const consultationService = {
  list: (patientId?: string) => http.get<Consultation[]>('/consultations', { params: { patientId } }).then((r) => r.data),
}

export const prescriptionService = {
  list: (params?: { patientId?: string; source?: string; q?: string }) => http.get<Prescription[]>('/prescriptions', { params }).then((r) => r.data),
  get: (id: string) => http.get<Prescription>(`/prescriptions/${id}`).then((r) => r.data),
  create: (data: NewPrescription) => http.post<Prescription>('/prescriptions', data).then((r) => r.data),
  verify: (code: string) => http.get<PrescriptionVerification>(`/prescriptions/verify/${encodeURIComponent(code)}`).then((r) => r.data),
}

export const medicineIntakeService = {
  list: (from?: string, to?: string) => http.get<MedicineIntake[]>('/medicine-intakes', { params: { from, to } }).then((r) => r.data),
  toggle: (data: { prescriptionId: string; medicine: string; date: string; slot: DoseSlot }) =>
    http.post<{ taken: boolean }>('/medicine-intakes/toggle', data).then((r) => r.data),
}
