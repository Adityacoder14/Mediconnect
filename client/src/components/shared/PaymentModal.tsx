import { useState } from 'react'
import { Banknote, CheckCircle2, CreditCard, Landmark, ShieldCheck, Smartphone } from 'lucide-react'
import toast from 'react-hot-toast'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Field'
import { Modal } from '@/components/ui/Modal'
import { billingService } from '@/services/billing.service'
import type { Invoice, PaymentMethod } from '@/types'
import { cn } from '@/utils/cn'
import { getErrorMessage } from '@/utils/errors'
import { formatCurrency } from '@/utils/format'

interface PaymentModalProps {
  invoice: Invoice | null
  /** 'online' = patient paying through the (simulated) gateway, 'counter' = reception recording a payment */
  mode: 'online' | 'counter'
  onClose: () => void
  onPaid: (inv: Invoice) => void
}

const ONLINE: { id: PaymentMethod; label: string; icon: typeof Smartphone; hint: string }[] = [
  { id: 'upi', label: 'UPI', icon: Smartphone, hint: 'Google Pay, PhonePe, Paytm, BHIM' },
  { id: 'card', label: 'Debit or credit card', icon: CreditCard, hint: 'Visa, Mastercard, RuPay' },
  { id: 'online', label: 'Net banking', icon: Landmark, hint: 'All major Indian banks' },
]

const COUNTER: { id: PaymentMethod; label: string; icon: typeof Smartphone; hint: string }[] = [
  { id: 'cash', label: 'Cash', icon: Banknote, hint: 'Collected at the counter' },
  { id: 'upi', label: 'UPI', icon: Smartphone, hint: 'Scanned at the counter' },
  { id: 'card', label: 'Card', icon: CreditCard, hint: 'Swiped on the POS machine' },
]

export function PaymentModal({ invoice, mode, onClose, onPaid }: PaymentModalProps) {
  const options = mode === 'online' ? ONLINE : COUNTER
  const [method, setMethod] = useState<PaymentMethod>(options[0].id)
  const [reference, setReference] = useState('')
  const [stage, setStage] = useState<'choose' | 'processing' | 'done'>('choose')

  if (!invoice) return null

  const pay = async () => {
    setStage('processing')
    try {
      // Demo gateway: simulate the bank redirect, then record the payment on the server
      if (mode === 'online') await new Promise((r) => setTimeout(r, 1400))
      const paid = await billingService.pay(invoice.id, method, reference || undefined)
      setStage('done')
      toast.success(mode === 'online' ? 'Payment successful' : 'Payment recorded')
      onPaid(paid)
    } catch (err) {
      setStage('choose')
      toast.error(getErrorMessage(err))
    }
  }

  return (
    <Modal
      open
      onClose={stage === 'processing' ? () => undefined : onClose}
      size="sm"
      title={mode === 'online' ? 'Pay online' : 'Record payment'}
      description={`${invoice.code}, ${formatCurrency(invoice.total)}`}
      footer={
        stage === 'done' ? (
          <Button onClick={onClose}>Done</Button>
        ) : (
          <>
            <Button variant="outline" onClick={onClose} disabled={stage === 'processing'}>
              Go back
            </Button>
            <Button onClick={pay} loading={stage === 'processing'}>
              {mode === 'online' ? `Pay ${formatCurrency(invoice.total)}` : 'Mark as paid'}
            </Button>
          </>
        )
      }
    >
      {stage === 'done' ? (
        <div className="flex flex-col items-center py-6 text-center">
          <CheckCircle2 className="h-14 w-14 text-emerald-500" />
          <p className="mt-3 text-lg font-semibold text-slate-900 dark:text-white">{formatCurrency(invoice.total)} paid</p>
          <p className="text-sm text-slate-500">A receipt is available as a PDF from the invoice.</p>
        </div>
      ) : (
        <div className="space-y-3">
          <div role="radiogroup" aria-label="Payment method" className="space-y-2">
            {options.map((o) => (
              <button
                key={o.id}
                type="button"
                role="radio"
                aria-checked={method === o.id}
                onClick={() => setMethod(o.id)}
                disabled={stage === 'processing'}
                className={cn(
                  'flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left transition-colors',
                  method === o.id ? 'border-brand-500 bg-brand-50 ring-2 ring-brand-500/20 dark:bg-brand-500/10' : 'border-line hover:bg-slate-50 dark:border-night-600 dark:hover:bg-night-700',
                )}
              >
                <o.icon className="h-5 w-5 text-brand-700 dark:text-brand-300" />
                <span>
                  <span className="block text-sm font-semibold text-slate-900 dark:text-white">{o.label}</span>
                  <span className="block text-xs text-slate-500">{o.hint}</span>
                </span>
              </button>
            ))}
          </div>
          {mode === 'counter' && method !== 'cash' && (
            <Input label="Transaction reference (optional)" value={reference} onChange={(e) => setReference(e.target.value)} placeholder="e.g. UPI ref 4183 2209 1127" />
          )}
          {mode === 'online' && (
            <p className="flex items-start gap-2 rounded-xl bg-paper px-3 py-2.5 text-xs text-slate-600 dark:bg-night-900 dark:text-slate-300">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
              Demo gateway: the payment is simulated and no money is charged.
            </p>
          )}
        </div>
      )}
    </Modal>
  )
}
