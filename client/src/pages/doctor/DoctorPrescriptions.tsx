import { useState } from 'react'
import { Link } from 'react-router-dom'
import { FilePlus2, FileText, ScanText } from 'lucide-react'
import { PrescriptionModal } from '@/components/shared/PrescriptionModal'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable } from '@/components/ui/DataTable'
import { ErrorState } from '@/components/ui/EmptyState'
import { PageHeader } from '@/components/ui/PageHeader'
import { SearchInput } from '@/components/ui/SearchInput'
import { Tabs } from '@/components/ui/Tabs'
import { useApi } from '@/hooks/useApi'
import { useDebounce } from '@/hooks/useDebounce'
import { prescriptionService } from '@/services/clinical.service'
import type { Prescription } from '@/types'
import { formatDate } from '@/utils/format'

export default function DoctorPrescriptions() {
  const [q, setQ] = useState('')
  const [source, setSource] = useState('all')
  const debounced = useDebounce(q)
  const { data, loading, error, reload } = useApi(() => prescriptionService.list({ q: debounced || undefined, source: source === 'all' ? undefined : source }), [debounced, source])
  const [open, setOpen] = useState<Prescription | null>(null)

  return (
    <div>
      <PageHeader
        title="Prescriptions"
        description="Everything you have prescribed, typed or digitised from paper."
        actions={
          <>
            <Link to="/doctor/ocr">
              <Button variant="outline" icon={<ScanText className="h-4 w-4" />}>
                Digitise paper prescription
              </Button>
            </Link>
            <Link to="/doctor/prescriptions/new">
              <Button icon={<FilePlus2 className="h-4 w-4" />}>New prescription</Button>
            </Link>
          </>
        }
      />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SearchInput className="w-full max-w-sm" value={q} onChange={setQ} placeholder="Search patient, medicine or diagnosis" />
        <Tabs
          value={source}
          onChange={setSource}
          tabs={[
            { id: 'all', label: 'All' },
            { id: 'digital', label: 'Typed' },
            { id: 'ocr', label: 'From OCR' },
          ]}
        />
      </div>
      {error && <ErrorState message={error} onRetry={() => void reload()} />}
      <Card>
        <DataTable<Prescription>
          data={data}
          loading={loading}
          rowKey={(r) => r.id}
          onRowClick={setOpen}
          empty={{ title: 'No prescriptions yet', icon: <FileText className="h-6 w-6" /> }}
          columns={[
            { key: 'code', header: 'Number', sortValue: (r) => r.code, render: (r) => <span className="num font-semibold">{r.code}</span> },
            { key: 'date', header: 'Date', sortValue: (r) => r.createdAt, render: (r) => formatDate(r.createdAt) },
            { key: 'patient', header: 'Patient', sortValue: (r) => r.patient?.user?.name ?? '', render: (r) => <span className="font-medium text-slate-900 dark:text-white">{r.patient?.user?.name}</span> },
            { key: 'diagnosis', header: 'Diagnosis', hideOnMobile: true, render: (r) => <span className="line-clamp-1">{r.diagnosis}</span> },
            { key: 'meds', header: 'Medicines', render: (r) => r.medicines.length },
            { key: 'source', header: 'Source', render: (r) => (r.source === 'ocr' ? <Badge tone="violet">OCR</Badge> : <Badge>Typed</Badge>) },
          ]}
        />
      </Card>
      <PrescriptionModal prescription={open} onClose={() => setOpen(null)} />
    </div>
  )
}
