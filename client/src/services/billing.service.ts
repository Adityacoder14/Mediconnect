import type { Invoice, InvoiceItem, PaymentMethod } from '@/types'
import { http } from './http'

export const billingService = {
  list: (params?: { status?: string; patientId?: string; q?: string; from?: string; to?: string }) => http.get<Invoice[]>('/invoices', { params }).then((r) => r.data),
  get: (id: string) => http.get<Invoice>(`/invoices/${id}`).then((r) => r.data),
  create: (data: { patientId: string; appointmentId?: string; items: InvoiceItem[]; discount: number; taxPercent: number }) =>
    http.post<Invoice>('/invoices', data).then((r) => r.data),
  pay: (id: string, method: PaymentMethod, transactionRef?: string) => http.post<Invoice>(`/invoices/${id}/pay`, { method, transactionRef }).then((r) => r.data),
  cancel: (id: string, reason: string) => http.patch<Invoice>(`/invoices/${id}/cancel`, { reason }).then((r) => r.data),
}
