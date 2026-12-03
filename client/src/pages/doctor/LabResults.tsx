import { useMemo, useState } from 'react'
import { AlertTriangle, FlaskConical } from 'lucide-react'
import { LabReportModal } from '@/components/shared/LabReportModal'
import { Badge, LabStatusBadge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { DataTable } from '@/components/ui/DataTable'
import { ErrorState } from '@/components/ui/EmptyState'
import { PageHeader } from '@/components/ui/PageHeader'
import { Tabs } from '@/components/ui/Tabs'
import { useApi } from '@/hooks/useApi'
import { useRealtime } from '@/hooks/useRealtime'
import { labService } from '@/services/lab.service'
import type { LabOrder } from '@/types'
import { formatDate, formatDateTime } from '@/utils/format'

export default function LabResults() {
  const { data, loading, error, reload } = useApi(() => labService.orders(), [])
  const [tab, setTab] = useState('flagged')
  const [open, setOpen] = useState<LabOrder | null>(null)
  useRealtime(['lab:changed'], () => void reload(true))

  const groups = useMemo(() => {
    const list = data ?? []
    return {
      flagged: list.filter((o) => o.status === 'completed' && o.results?.some((r) => r.flag !== 'normal')),
      pending: list.filter((o) => ['ordered', 'sample_collected', 'processing'].includes(o.status)),
      completed: list.filter((o) => o.status === 'completed'),
    }
  }, [data])
  const rows = groups[tab as keyof typeof groups]

  return (
    <div>
      <PageHeader title="Lab results" description="Tests you ordered. Abnormal results come first so nothing important is missed." />
      <Tabs
        className="mb-4"
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'flagged', label: 'Needs review', count: groups.flagged.length },
          { id: 'pending', label: 'In progress', count: groups.pending.length },
          { id: 'completed', label: 'All reports', count: groups.completed.length },
        ]}
      />
      {error && <ErrorState message={error} onRetry={() => void reload()} />}
      <Card>
        <DataTable<LabOrder>
          data={rows}
          loading={loading}
          rowKey={(o) => o.id}
          onRowClick={setOpen}
          empty={{ title: 'Nothing here', icon: <FlaskConical className="h-6 w-6" /> }}
          columns={[
            { key: 'patient', header: 'Patient', sortValue: (o) => o.patient?.user?.name ?? '', render: (o) => <span className="font-semibold text-slate-900 dark:text-white">{o.patient?.user?.name}</span> },
            { key: 'test', header: 'Test', render: (o) => o.test?.name },
            { key: 'ordered', header: 'Ordered', sortValue: (o) => o.orderedAt, render: (o) => formatDate(o.orderedAt) },
            { key: 'priority', header: 'Priority', hideOnMobile: true, render: (o) => (o.priority === 'urgent' ? <Badge tone="danger">Urgent</Badge> : <span className="text-sm text-slate-500">Routine</span>) },
            { key: 'status', header: 'Status', render: (o) => <LabStatusBadge status={o.status} /> },
            {
              key: 'flags',
              header: 'Result',
              render: (o) => {
                const flagged = o.results?.filter((r) => r.flag !== 'normal') ?? []
                if (o.status !== 'completed') return <span className="text-xs text-slate-400">{o.sampleCollectedAt ? `Sample ${formatDateTime(o.sampleCollectedAt)}` : 'Awaiting sample'}</span>
                return flagged.length ? (
                  <span className="inline-flex items-center gap-1 text-sm font-semibold text-pulse-600">
                    <AlertTriangle className="h-4 w-4" /> {flagged.map((r) => r.parameter).slice(0, 2).join(', ')}
                  </span>
                ) : (
                  <span className="text-sm text-emerald-700 dark:text-emerald-300">Normal</span>
                )
              },
            },
          ]}
        />
      </Card>
      <LabReportModal order={open} onClose={() => setOpen(null)} />
    </div>
  )
}
