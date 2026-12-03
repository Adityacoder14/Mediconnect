import type { AuthResponse, Gender, Me, Patient } from '@/types'
import { http } from './http'

export interface RegisterData {
  name: string
  email: string
  phone: string
  password: string
  gender: Gender
  dob: string
}

export interface ProfileUpdate {
  name?: string
  phone?: string
  avatar?: string
  patient?: Partial<Patient>
  doctor?: { bio?: string; languages?: string[] }
}

export const authService = {
  login: (email: string, password: string) => http.post<AuthResponse>('/auth/login', { email, password }).then((r) => r.data),
  register: (data: RegisterData) => http.post<AuthResponse>('/auth/register', data).then((r) => r.data),
  google: (credential: string) => http.post<AuthResponse>('/auth/google', { credential }).then((r) => r.data),
  me: () => http.get<Me>('/auth/me').then((r) => r.data),
  updateMe: (data: ProfileUpdate) => http.patch<Me>('/auth/me', data).then((r) => r.data),
  changePassword: (currentPassword: string, newPassword: string) =>
    http.post<{ message: string }>('/auth/change-password', { currentPassword, newPassword }).then((r) => r.data),
  forgotPassword: (email: string) =>
    http.post<{ message: string; demoResetToken?: string }>('/auth/forgot-password', { email }).then((r) => r.data),
  resetPassword: (token: string, password: string) =>
    http.post<{ message: string }>('/auth/reset-password', { token, password }).then((r) => r.data),
  logout: () => http.post('/auth/logout').then((r) => r.data),
}
