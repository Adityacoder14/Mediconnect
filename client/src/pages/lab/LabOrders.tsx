import { useMemo, useState } from 'react'
import { Ban, ClipboardCheck, Cog, FileText, FlaskConical, PenLine } from 'lucide-react'
import toast from 'react-hot-toast'
import { LabReportModal } from '@/components/shared/LabReportModal'
import { Badge, LabStatusBadge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable } from '@/components/ui/DataTable'
import { ErrorState } from '@/components/ui/EmptyState'
import { ConfirmDialog } from '@/components/ui/Modal'
import { PageHeader } from '@/components/ui/PageHeader'
import { SearchInput } from '@/components/ui/SearchInput'
import { Tabs } from '@/components/ui/Tabs'
import { useApi } from '@/hooks/useApi'
import { useRealtime } from '@/hooks/useRealtime'
import { labService } from '@/services/lab.service'
import type { LabOrder, LabOrderStatus } from '@/types'
import { getErrorMessage } from '@/utils/errors'
import { ageFromDob, formatDateTime, timeAgo } from '@/utils/format'
import { ResultEntryModal } from './ResultEntryModal'

export default function LabOrders() {
  const { data, loading, error, reload, setData } = useApi(() => labService.orders(), [])
  const [tab, setTab] = useState<LabOrderStatus>('ordered')
  const [q, setQ] = useState('')
  const [entering, setEntering] = useState<LabOrder | null>(null)
  const [viewing, setViewing] = useState<LabOrder | null>(null)
  const [cancelling, setCancelling] = useState<LabOrder | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  useRealtime(['lab:changed'], () => void reload(true))

  const counts = useMemo(() => {
    const c = { ordered: 0, sample_collected: 0, processing: 0, completed: 0, cancelled: 0 } as Record<LabOrderStatus, number>
    for (const o of data ?? []) c[o.status]++
    return c
  }, [data])

  const rows = (data ?? []).filter((o) => o.status === tab && (!q || o.patient?.user?.name.toLowerCase().includes(q.toLowerCase()) || o.code.toLowerCase().includes(q.toLowerCase()) || o.test?.name.toLowerCase().includes(q.toLowerCase())))

  const replace = (o: LabOrder) => setData((list) => list?.map((x) => (x.id === o.id ? o : x)) ?? null)

  const move = async (o: LabOrder, status: LabOrderStatus) => {
    setBusy(o.id)
    try {
      replace(await labService.setStatus(o.id, status))
      toast.success(status === 'sample_collected' ? 'Sample collected' : status === 'processing' ? 'Moved to processing' : 'Order cancelled')
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setBusy(null)
    }
  }

  return (
    <div>
      <PageHeader title="Test orders" description="Collect samples, process them and upload results. Urgent tests stay at the top." />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Tabs
          value={tab}
          onChange={(v) => setTab(v as LabOrderStatus)}
          tabs={[
            { id: 'ordered', label: 'To collect', count: counts.ordered },
            { id: 'sample_collected', label: 'Collected', count: counts.sample_collected },
            { id: 'processing', label: 'Processing', count: counts.processing },
            { id: 'completed', label: 'Reported', count: counts.completed },
            { id: 'cancelled', label: 'Cancelled', count: counts.cancelled },
          ]}
        />
        <SearchInput className="ml-auto w-full max-w-xs" value={q} onChange={setQ} placeholder="Search patient, test or order ID" />
      </div>
      {error && <ErrorState message={error} onRetry={() => void reload()} />}
      <Card>
        <DataTable<LabOrder>
          data={rows}
          loading={loading}
          rowKey={(o) => o.id}
          pageSize={12}
          empty={{ title: 'No orders in this stage', icon: <FlaskConical className="h-6 w-6" /> }}
          columns={[
            {
              key: 'order',
              header: 'Order',
              render: (o) => (
                <div>
                  <p className="num font-semibold text-slate-900 dark:text-white">{o.code}</p>
                  {o.priority === 'urgent' && <Badge tone="danger">Urgent</Badge>}
                </div>
              ),
            },
            {
              key: 'patient',
              header: 'Patient',
              sortValue: (o) => o.patient?.user?.name ?? '',
              render: (o) => (
                <div>
                  <p className="font-medium text-slate-900 dark:text-white">{o.patient?.user?.name}</p>
                  <p className="text-xs text-slate-500">
                    {o.patient?.code}, {ageFromDob(o.patient?.dob) ?? '-'} yrs
                  </p>
                </div>
              ),
            },
            {
              key: 'test',
              header: 'Test',
              sortValue: (o) => o.test?.name ?? '',
              render: (o) => (
                <div>
                  <p className="font-medium">{o.test?.name}</p>
                  <p className="text-xs text-slate-500">{o.test?.sampleType}</p>
                </div>
              ),
            },
            { key: 'doctor', header: 'Ordered by', hideOnMobile: true, render: (o) => <span className="text-sm">{o.doctor?.user?.name ?? 'Reception'}</span> },
            { key: 'time', header: 'Ordered', sortValue: (o) => o.orderedAt, hideOnMobile: true, render: (o) => <span className="text-xs text-slate-500" title={formatDateTime(o.orderedAt)}>{timeAgo(o.orderedAt)}</span> },
            { key: 'status', header: 'Status', render: (o) => <LabStatusBadge status={o.status} /> },
            {
              key: 'actions',
              header: '',
              className: 'text-right',
              render: (o) => (
                <div className="flex justify-end gap-1">
                  {o.status === 'ordered' && (
                    <Button size="sm" icon={<ClipboardCheck className="h-4 w-4" />} loading={busy === o.id} onClick={() => void move(o, 'sample_collected')}>
                      Collect sample
                    </Button>
                  )}
                  {o.status === 'sample_collected' && (
                    <Button size="sm" variant="secondary" icon={<Cog className="h-4 w-4" />} loading={busy === o.id} onClick={() => void move(o, 'processing')}>
                      Start processing
                    </Button>
                  )}
                  {(o.status === 'sample_collected' || o.status === 'processing') && (
                    <Button size="sm" icon={<PenLine className="h-4 w-4" />} onClick={() => setEntering(o)}>
                      Enter results
                    </Button>
                  )}
                  {o.status === 'completed' && (
                    <Button size="sm" variant="outline" icon={<FileText className="h-4 w-4" />} onClick={() => setViewing(o)}>
                      Report
                    </Button>
                  )}
                  {['ordered', 'sample_collected', 'processing'].includes(o.status) && (
                    <Button size="icon" variant="ghost" aria-label="Cancel order" title="Cancel order" onClick={() => setCancelling(o)}>
                      <Ban className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              ),
            },
          ]}
        />
      </Card>
      {entering && <ResultEntryModal order={entering} onClose={() => setEntering(null)} onDone={(o) => { replace(o); setEntering(null); setTab('completed') }} />}
      <LabReportModal order={viewing} onClose={() => setViewing(null)} />
      <ConfirmDialog
        open={Boolean(cancelling)}
        title="Cancel this test?"
        message={`${cancelling?.test?.name} for ${cancelling?.patient?.user?.name} will be cancelled.`}
        confirmLabel="Cancel test"
        tone="danger"
        onClose={() => setCancelling(null)}
        onConfirm={() => {
          if (cancelling) void move(cancelling, 'cancelled')
          setCancelling(null)
        }}
      />
    </div>
  )
}
