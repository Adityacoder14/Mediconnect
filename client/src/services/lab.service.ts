import type { FileRef, Invoice, LabOrder, LabOrderStatus, LabResult, LabTest } from '@/types'
import { http } from './http'

export const labService = {
  tests: () => http.get<LabTest[]>('/lab/tests').then((r) => r.data),
  createTest: (data: Partial<LabTest>) => http.post<LabTest>('/lab/tests', data).then((r) => r.data),
  updateTest: (id: string, data: Partial<LabTest>) => http.patch<LabTest>(`/lab/tests/${id}`, data).then((r) => r.data),
  orders: (params?: { status?: string; patientId?: string; q?: string; date?: string }) => http.get<LabOrder[]>('/lab/orders', { params }).then((r) => r.data),
  order: (id: string) => http.get<LabOrder>(`/lab/orders/${id}`).then((r) => r.data),
  createOrders: (data: { patientId: string; testIds: string[]; priority: 'routine' | 'urgent'; notes?: string }) =>
    http.post<{ orders: LabOrder[]; invoice: Invoice }>('/lab/orders', data).then((r) => r.data),
  setStatus: (id: string, status: LabOrderStatus) => http.patch<LabOrder>(`/lab/orders/${id}/status`, { status }).then((r) => r.data),
  submitResults: (id: string, data: { results: Pick<LabResult, 'parameter' | 'value' | 'flag'>[]; remarks: string; reportFile?: FileRef }) =>
    http.patch<LabOrder>(`/lab/orders/${id}/results`, data).then((r) => r.data),
}
