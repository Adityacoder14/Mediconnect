import { useMemo, useState } from 'react'
import { FileText, ScanText } from 'lucide-react'
import { PrescriptionModal } from '@/components/shared/PrescriptionModal'
import { Avatar } from '@/components/ui/Avatar'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { EmptyState, ErrorState } from '@/components/ui/EmptyState'
import { PageHeader } from '@/components/ui/PageHeader'
import { SearchInput } from '@/components/ui/SearchInput'
import { PageLoader } from '@/components/ui/Spinner'
import { useApi } from '@/hooks/useApi'
import { useRealtime } from '@/hooks/useRealtime'
import { prescriptionService } from '@/services/clinical.service'
import type { Prescription } from '@/types'
import { formatDate } from '@/utils/format'
import { isPrescriptionActive } from '@/utils/medicine'

export default function PatientPrescriptions() {
  const { data, loading, error, reload } = useApi(() => prescriptionService.list(), [])
  const [q, setQ] = useState('')
  const [open, setOpen] = useState<Prescription | null>(null)
  useRealtime(['records:changed'], () => void reload(true))

  const list = useMemo(() => {
    const s = q.toLowerCase()
    return (data ?? []).filter((rx) => !s || rx.diagnosis.toLowerCase().includes(s) || rx.code.toLowerCase().includes(s) || rx.doctor?.user?.name.toLowerCase().includes(s) || rx.medicines.some((m) => m.name.toLowerCase().includes(s)))
  }, [data, q])

  return (
    <div>
      <PageHeader title="Prescriptions" description="Every prescription from your doctors, including old paper ones digitised with OCR. Download any of them as a PDF with a verification QR code." />
      <SearchInput className="mb-4 max-w-md" value={q} onChange={setQ} placeholder="Search by medicine, doctor or diagnosis" />
      {error && <ErrorState message={error} onRetry={() => void reload()} />}
      {loading && !data ? (
        <PageLoader />
      ) : list.length === 0 ? (
        <Card>
          <EmptyState icon={<FileText className="h-6 w-6" />} title="No prescriptions found" description="Prescriptions appear here after your consultations." />
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {list.map((rx) => {
            const active = isPrescriptionActive(rx)
            return (
              <button key={rx.id} type="button" onClick={() => setOpen(rx)} className="card p-5 text-left transition-colors hover:border-brand-300">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Avatar name={rx.doctor?.user?.name ?? ''} />
                    <div>
                      <p className="font-semibold text-slate-900 dark:text-white">{rx.diagnosis}</p>
                      <p className="text-sm text-slate-500">
                        {rx.doctor?.user?.name}, {formatDate(rx.createdAt)}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    {active && <Badge tone="success">Active</Badge>}
                    {rx.source === 'ocr' && (
                      <Badge tone="violet">
                        <ScanText className="h-3 w-3" /> OCR
                      </Badge>
                    )}
                  </div>
                </div>
                <ul className="mt-4 space-y-1 text-sm">
                  {rx.medicines.slice(0, 3).map((m, i) => (
                    <li key={i} className="flex justify-between gap-3">
                      <span className="truncate font-medium text-slate-800 dark:text-slate-100">{m.name}</span>
                      <span className="shrink-0 text-slate-500">{m.frequency.split(' (')[0]}, {m.duration}</span>
                    </li>
                  ))}
                  {rx.medicines.length > 3 && <li className="text-xs text-slate-500">and {rx.medicines.length - 3} more</li>}
                </ul>
                <p className="num mt-3 text-xs text-slate-400">{rx.code}</p>
              </button>
            )
          })}
        </div>
      )}
      <PrescriptionModal prescription={open} onClose={() => setOpen(null)} />
    </div>
  )
}
