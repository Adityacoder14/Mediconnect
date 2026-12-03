import type { AdminOverview, AppNotification, AuditLog, ClinicSettings, DoctorOverview, FileRef, LabOverview, ReceptionOverview } from '@/types'
import { http } from './http'

export const notificationService = {
  list: () => http.get<AppNotification[]>('/notifications').then((r) => r.data),
  markRead: (id: string) => http.patch(`/notifications/${id}/read`).then((r) => r.data),
  markAllRead: () => http.patch('/notifications/read-all').then((r) => r.data),
  remove: (id: string) => http.delete(`/notifications/${id}`).then((r) => r.data),
}

export const analyticsService = {
  admin: () => http.get<AdminOverview>('/analytics/admin').then((r) => r.data),
  doctor: () => http.get<DoctorOverview>('/analytics/doctor').then((r) => r.data),
  reception: () => http.get<ReceptionOverview>('/analytics/reception').then((r) => r.data),
  lab: () => http.get<LabOverview>('/analytics/lab').then((r) => r.data),
  auditLogs: (params?: { q?: string; role?: string }) => http.get<AuditLog[]>('/audit-logs', { params }).then((r) => r.data),
}

export interface PublicStats {
  doctors: number
  departments: number
  patients: number
  consultations: number
  avgRating: number
}

export const settingsService = {
  get: () => http.get<ClinicSettings>('/settings').then((r) => r.data),
  update: (data: Partial<ClinicSettings>) => http.patch<ClinicSettings>('/settings', data).then((r) => r.data),
  publicStats: () => http.get<PublicStats>('/public/stats').then((r) => r.data),
}

export interface SystemStatus {
  api: { ok: boolean; uptimeSeconds: number; node: string; env: string }
  database: { ok: boolean; name: string; host: string; sizeKb: number; collections: number }
  storage: 'cloudinary' | 'local'
  ai: { ok: boolean; ocrEngine?: string; symptomModel?: string; accuracy?: number }
  realtime: { connectedClients: number }
  email: boolean
  googleOAuth: boolean
  demoReset: boolean
}

/** Admin only, real backend only */
export const systemService = {
  status: () => http.get<SystemStatus>('/system/status').then((r) => r.data),
  resetDemo: () => http.post<{ ok: boolean; counts: Record<string, number> }>('/system/reset-demo').then((r) => r.data),
}

export const uploadService = {
  upload: (file: File) => {
    const form = new FormData()
    form.append('file', file)
    return http.post<FileRef>('/uploads', form).then((r) => r.data)
  },
}
