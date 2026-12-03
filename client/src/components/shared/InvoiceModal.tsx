import { useState } from 'react'
import { Ban, CreditCard, Download } from 'lucide-react'
import toast from 'react-hot-toast'
import { InvoiceStatusBadge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog, Modal } from '@/components/ui/Modal'
import { Input } from '@/components/ui/Field'
import { PAYMENT_METHODS } from '@/config/constants'
import { useClinicSettings } from '@/hooks/useClinicSettings'
import { billingService } from '@/services/billing.service'
import type { Invoice } from '@/types'
import { getErrorMessage } from '@/utils/errors'
import { formatCurrency, formatDateTime } from '@/utils/format'
import { downloadInvoicePdf } from '@/utils/pdf'
import { PaymentModal } from './PaymentModal'

interface InvoiceModalProps {
  invoice: Invoice | null
  mode: 'patient' | 'staff'
  onClose: () => void
  onChanged: (inv: Invoice) => void
}

export function InvoiceModal({ invoice, mode, onClose, onChanged }: InvoiceModalProps) {
  const settings = useClinicSettings()
  const [paying, setPaying] = useState(false)
  const [cancelOpen, setCancelOpen] = useState(false)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  if (!invoice) return null
  const inv = invoice

  const cancel = async () => {
    setBusy(true)
    try {
      const updated = await billingService.cancel(inv.id, reason)
      toast.success('Invoice cancelled')
      setCancelOpen(false)
      onChanged(updated)
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Modal
        open={!paying && !cancelOpen}
        onClose={onClose}
        size="lg"
        title={`Invoice ${inv.code}`}
        description={`${inv.patient?.user?.name ?? ''}, ${formatDateTime(inv.createdAt)}`}
        footer={
          <>
            {mode === 'staff' && inv.status === 'unpaid' && (
              <Button variant="ghost" className="mr-auto text-pulse-600" icon={<Ban className="h-4 w-4" />} onClick={() => setCancelOpen(true)}>
                Cancel invoice
              </Button>
            )}
            <Button variant="outline" icon={<Download className="h-4 w-4" />} onClick={() => downloadInvoicePdf(inv, settings)}>
              PDF
            </Button>
            {inv.status === 'unpaid' && (
              <Button icon={<CreditCard className="h-4 w-4" />} onClick={() => setPaying(true)}>
                {mode === 'patient' ? `Pay ${formatCurrency(inv.total)}` : 'Record payment'}
              </Button>
            )}
          </>
        }
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <InvoiceStatusBadge status={inv.status} />
            {inv.paidAt && (
              <span className="text-sm text-slate-500">
                Paid {formatDateTime(inv.paidAt)} by {PAYMENT_METHODS[inv.paymentMethod ?? 'cash']}
                {inv.transactionRef ? `, ref ${inv.transactionRef}` : ''}
              </span>
            )}
          </div>
          <div className="overflow-hidden rounded-xl border border-line dark:border-night-600">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500 dark:bg-night-900 dark:text-slate-400">
                <tr>
                  <th className="px-3 py-2 font-semibold">Item</th>
                  <th className="px-3 py-2 text-right font-semibold">Qty</th>
                  <th className="px-3 py-2 text-right font-semibold">Amount</th>
                </tr>
              </thead>
              <tbody>
                {inv.items.map((item, i) => (
                  <tr key={i} className="border-t border-line dark:border-night-700">
                    <td className="px-3 py-2.5">
                      <span className="font-medium text-slate-800 dark:text-slate-100">{item.description}</span>
                      <span className="ml-2 text-xs text-slate-500 capitalize">{item.category}</span>
                    </td>
                    <td className="num px-3 py-2.5 text-right">{item.quantity}</td>
                    <td className="num px-3 py-2.5 text-right">{formatCurrency(item.unitPrice * item.quantity)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <dl className="ml-auto max-w-xs space-y-1.5 text-sm">
            <div className="flex justify-between">
              <dt className="text-slate-500">Subtotal</dt>
              <dd className="num">{formatCurrency(inv.subtotal)}</dd>
            </div>
            {inv.discount > 0 && (
              <div className="flex justify-between">
                <dt className="text-slate-500">Discount</dt>
                <dd className="num">- {formatCurrency(inv.discount)}</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-slate-500">Tax ({inv.taxPercent}%)</dt>
              <dd className="num">{formatCurrency(inv.tax)}</dd>
            </div>
            <div className="flex justify-between border-t border-line pt-2 text-base font-bold text-slate-900 dark:border-night-600 dark:text-white">
              <dt>Total</dt>
              <dd className="num">{formatCurrency(inv.total)}</dd>
            </div>
          </dl>
        </div>
      </Modal>

      {paying && (
        <PaymentModal
          invoice={inv}
          mode={mode === 'patient' ? 'online' : 'counter'}
          onClose={() => setPaying(false)}
          onPaid={(paid) => onChanged(paid)}
        />
      )}

      <ConfirmDialog
        open={cancelOpen}
        title={`Cancel ${inv.code}?`}
        message="The bill will be marked as cancelled. This cannot be undone."
        confirmLabel="Cancel invoice"
        tone="danger"
        loading={busy}
        onConfirm={cancel}
        onClose={() => setCancelOpen(false)}
      >
        <Input label="Reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Created twice by mistake" />
      </ConfirmDialog>
    </>
  )
}
