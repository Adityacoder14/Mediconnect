import type { AiAssessment, Appointment, AppointmentStatus, AppointmentType, Consultation, DoctorQueue, Invoice, LabOrder, Medicine, Prescription, Vitals } from '@/types'
import { http } from './http'

export interface AppointmentFilters {
  status?: string
  date?: string
  from?: string
  to?: string
  doctorId?: string
  patientId?: string
  q?: string
  sort?: 'asc' | 'desc'
}

export interface BookingData {
  doctorId: string
  date: string
  time: string
  type: AppointmentType
  reason: string
  patientId?: string
  aiAssessment?: AiAssessment
}

export interface CompleteVisitData {
  vitals?: Partial<Vitals>
  chiefComplaint: string
  symptoms: string[]
  diagnosis: string
  notes: string
  medicines: Medicine[]
  advice: string
  followUpDate?: string
  labTestIds: string[]
  labPriority: 'routine' | 'urgent'
}

export interface CompleteVisitResult {
  appointment: Appointment
  consultation: Consultation
  prescription?: Prescription
  labOrders: LabOrder[]
  invoice: Invoice
}

export const appointmentService = {
  list: (params?: AppointmentFilters) => http.get<Appointment[]>('/appointments', { params }).then((r) => r.data),
  get: (id: string) => http.get<Appointment>(`/appointments/${id}`).then((r) => r.data),
  book: (data: BookingData) => http.post<Appointment>('/appointments', data).then((r) => r.data),
  setStatus: (id: string, status: AppointmentStatus, reason?: string) =>
    http.patch<Appointment>(`/appointments/${id}/status`, { status, reason }).then((r) => r.data),
  reschedule: (id: string, date: string, time: string) => http.patch<Appointment>(`/appointments/${id}/reschedule`, { date, time }).then((r) => r.data),
  complete: (id: string, data: CompleteVisitData) => http.post<CompleteVisitResult>(`/appointments/${id}/complete`, data).then((r) => r.data),
  rate: (id: string, stars: number, comment: string) => http.post<Appointment>(`/appointments/${id}/rating`, { stars, comment }).then((r) => r.data),
  queue: (date?: string) => http.get<DoctorQueue[]>('/queue', { params: { date } }).then((r) => r.data),
}
