import type { Department, Doctor, Patient, PatientRecord, Role, SlotsResponse, User } from '@/types'
import { http } from './http'

export interface NewUser {
  name: string
  email: string
  phone: string
  role: Role
  password?: string
  doctor?: Partial<Doctor>
}

export interface NewPatient extends Partial<Patient> {
  name: string
  email?: string
  phone: string
}

export interface Review {
  stars: number
  comment: string
  createdAt: string
  patientName: string
}

export const userService = {
  list: (params?: { role?: string; q?: string; status?: string }) => http.get<User[]>('/users', { params }).then((r) => r.data),
  create: (data: NewUser) => http.post<{ user: User; tempPassword?: string }>('/users', data).then((r) => r.data),
  update: (id: string, data: Partial<User>) => http.patch<User>(`/users/${id}`, data).then((r) => r.data),
  setActive: (id: string, isActive: boolean) => http.patch<User>(`/users/${id}/status`, { isActive }).then((r) => r.data),
  resetPassword: (id: string) => http.post<{ tempPassword: string }>(`/users/${id}/reset-password`).then((r) => r.data),
  remove: (id: string) => http.delete(`/users/${id}`).then((r) => r.data),
}

export const departmentService = {
  list: () => http.get<Department[]>('/departments').then((r) => r.data),
  create: (data: Partial<Department>) => http.post<Department>('/departments', data).then((r) => r.data),
  update: (id: string, data: Partial<Department>) => http.patch<Department>(`/departments/${id}`, data).then((r) => r.data),
  remove: (id: string) => http.delete(`/departments/${id}`).then((r) => r.data),
}

export const doctorService = {
  list: (params?: { departmentId?: string; q?: string; all?: string }) => http.get<Doctor[]>('/doctors', { params }).then((r) => r.data),
  get: (id: string) => http.get<Doctor>(`/doctors/${id}`).then((r) => r.data),
  me: () => http.get<Doctor>('/doctors/me').then((r) => r.data),
  slots: (id: string, date: string, ignore?: string) => http.get<SlotsResponse>(`/doctors/${id}/slots`, { params: { date, ignore } }).then((r) => r.data),
  reviews: (id: string) => http.get<Review[]>(`/doctors/${id}/reviews`).then((r) => r.data),
  updateSchedule: (data: Partial<Doctor>) => http.patch<Doctor>('/doctors/me/schedule', data).then((r) => r.data),
  update: (id: string, data: Partial<Doctor>) => http.patch<Doctor>(`/doctors/${id}`, data).then((r) => r.data),
}

export const patientService = {
  list: (params?: { q?: string; mine?: string }) => http.get<Patient[]>('/patients', { params }).then((r) => r.data),
  create: (data: NewPatient) => http.post<{ patient: Patient; tempPassword: string }>('/patients', data).then((r) => r.data),
  get: (id: string) => http.get<Patient>(`/patients/${id}`).then((r) => r.data),
  update: (id: string, data: Partial<Patient> & { name?: string; phone?: string }) => http.patch<Patient>(`/patients/${id}`, data).then((r) => r.data),
  record: (id: string) => http.get<PatientRecord>(`/patients/${id}/record`).then((r) => r.data),
  myRecord: () => http.get<PatientRecord>('/patients/me/record').then((r) => r.data),
}
