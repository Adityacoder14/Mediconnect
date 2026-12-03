import { useMemo, useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { Button } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Field'
import { Modal } from '@/components/ui/Modal'
import { useApi } from '@/hooks/useApi'
import { useClinicSettings } from '@/hooks/useClinicSettings'
import { billingService } from '@/services/billing.service'
import { labService } from '@/services/lab.service'
import { doctorService } from '@/services/people.service'
import type { Invoice, InvoiceItem, InvoiceItemCategory, Patient } from '@/types'
import { getErrorMessage } from '@/utils/errors'
import { formatCurrency } from '@/utils/format'
import { PatientPicker } from './PatientPicker'

const PROCEDURES: { description: string; unitPrice: number }[] = [
  { description: 'Dressing', unitPrice: 150 },
  { description: 'Injection charges', unitPrice: 100 },
  { description: 'Nebulisation', unitPrice: 200 },
  { description: 'ECG', unitPrice: 300 },
  { description: 'Blood sugar (glucometer)', unitPrice: 60 },
]

export function CreateInvoiceModal({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (inv: Invoice) => void }) {
  const settings = useClinicSettings()
  const doctors = useApi(() => doctorService.list(), [])
  const tests = useApi(() => labService.tests(), [])
  const [patient, setPatient] = useState<Patient | null>(null)
  const [items, setItems] = useState<InvoiceItem[]>([])
  const [discount, setDiscount] = useState('0')
  const [busy, setBusy] = useState(false)

  const subtotal = items.reduce((s, i) => s + i.quantity * i.unitPrice, 0)
  const disc = Math.min(subtotal, Number(discount) || 0)
  const tax = Math.round(((subtotal - disc) * settings.taxPercent) / 100)
  const total = subtotal - disc + tax

  const presets = useMemo(
    () => [
      ...(doctors.data ?? []).map((d) => ({ key: `doc-${d.id}`, label: `Consultation: ${d.user?.name}`, item: { description: `Consultation: ${d.user?.name}`, category: 'consultation' as InvoiceItemCategory, quantity: 1, unitPrice: d.fee } })),
      ...(tests.data ?? []).map((t) => ({ key: `lab-${t.id}`, label: `Lab: ${t.name}`, item: { description: t.name, category: 'lab' as InvoiceItemCategory, quantity: 1, unitPrice: t.price } })),
      ...PROCEDURES.map((p) => ({ key: `proc-${p.description}`, label: `Procedure: ${p.description}`, item: { ...p, category: 'procedure' as InvoiceItemCategory, quantity: 1 } })),
    ],
    [doctors.data, tests.data],
  )

  const close = () => {
    setPatient(null)
    setItems([])
    setDiscount('0')
    onClose()
  }

  const submit = async () => {
    if (!patient) return
    setBusy(true)
    try {
      const inv = await billingService.create({ patientId: patient.id, items, discount: disc, taxPercent: settings.taxPercent })
      toast.success(`Invoice ${inv.code} created`)
      onCreated(inv)
      close()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={close}
      size="xl"
      title="Create a bill"
      footer={
        <>
          <Button variant="outline" onClick={close}>
            Cancel
          </Button>
          <Button onClick={submit} loading={busy} disabled={!patient || !items.length}>
            Create bill for {formatCurrency(total)}
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <PatientPicker value={patient} onChange={setPatient} />
        <Select
          label="Add an item"
          value=""
          onChange={(e) => {
            const p = presets.find((x) => x.key === e.target.value)
            if (p) setItems((list) => [...list, { ...p.item }])
          }}
          placeholder="Choose a consultation, test or procedure"
          options={presets.map((p) => ({ value: p.key, label: p.label }))}
        />
        {items.length > 0 && (
          <div className="overflow-hidden rounded-xl border border-line dark:border-night-600">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500 dark:bg-night-900">
                <tr>
                  <th className="px-3 py-2 font-semibold">Item</th>
                  <th className="w-20 px-3 py-2 font-semibold">Qty</th>
                  <th className="w-32 px-3 py-2 font-semibold">Rate (₹)</th>
                  <th className="w-28 px-3 py-2 text-right font-semibold">Amount</th>
                  <th className="w-10" />
                </tr>
              </thead>
              <tbody>
                {items.map((it, i) => (
                  <tr key={i} className="border-t border-line dark:border-night-700">
                    <td className="px-3 py-2">
                      <input className="field py-1.5" value={it.description} onChange={(e) => setItems((l) => l.map((x, j) => (j === i ? { ...x, description: e.target.value } : x)))} aria-label="Item description" />
                    </td>
                    <td className="px-3 py-2">
                      <input type="number" min={1} className="field num py-1.5" value={it.quantity} onChange={(e) => setItems((l) => l.map((x, j) => (j === i ? { ...x, quantity: Math.max(1, Number(e.target.value)) } : x)))} aria-label="Quantity" />
                    </td>
                    <td className="px-3 py-2">
                      <input type="number" min={0} className="field num py-1.5" value={it.unitPrice} onChange={(e) => setItems((l) => l.map((x, j) => (j === i ? { ...x, unitPrice: Math.max(0, Number(e.target.value)) } : x)))} aria-label="Rate" />
                    </td>
                    <td className="num px-3 py-2 text-right font-semibold">{formatCurrency(it.quantity * it.unitPrice)}</td>
                    <td className="px-1">
                      <Button variant="ghost" size="icon" aria-label="Remove item" onClick={() => setItems((l) => l.filter((_, j) => j !== i))}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Button variant="ghost" size="sm" icon={<Plus className="h-4 w-4" />} onClick={() => setItems((l) => [...l, { description: 'Other charges', category: 'other', quantity: 1, unitPrice: 0 }])}>
          Add a custom line
        </Button>
        <div className="flex flex-wrap items-end justify-between gap-4 border-t border-line pt-4 dark:border-night-600">
          <Input label="Discount (₹)" type="number" min={0} value={discount} onChange={(e) => setDiscount(e.target.value)} wrapperClassName="w-40" hint="e.g. 10% for senior citizens" />
          <dl className="w-56 space-y-1 text-sm">
            <div className="flex justify-between">
              <dt className="text-slate-500">Subtotal</dt>
              <dd className="num">{formatCurrency(subtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Discount</dt>
              <dd className="num">- {formatCurrency(disc)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Tax ({settings.taxPercent}%)</dt>
              <dd className="num">{formatCurrency(tax)}</dd>
            </div>
            <div className="flex justify-between border-t border-line pt-1 text-base font-bold dark:border-night-600">
              <dt>Total</dt>
              <dd className="num">{formatCurrency(total)}</dd>
            </div>
          </dl>
        </div>
      </div>
    </Modal>
  )
}
