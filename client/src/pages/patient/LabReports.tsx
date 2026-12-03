import { useState } from 'react'
import { AlertTriangle, FlaskConical } from 'lucide-react'
import { LabReportModal } from '@/components/shared/LabReportModal'
import { LabStatusBadge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { DataTable } from '@/components/ui/DataTable'
import { ErrorState } from '@/components/ui/EmptyState'
import { PageHeader } from '@/components/ui/PageHeader'
import { useApi } from '@/hooks/useApi'
import { useRealtime } from '@/hooks/useRealtime'
import { labService } from '@/services/lab.service'
import type { LabOrder } from '@/types'
import { formatDate } from '@/utils/format'

export default function LabReports() {
  const { data, loading, error, reload } = useApi(() => labService.orders(), [])
  const [open, setOpen] = useState<LabOrder | null>(null)
  useRealtime(['lab:changed'], () => void reload(true))

  return (
    <div>
      <PageHeader title="Lab reports" description="Track your tests from sample collection to report. Values outside the normal range are highlighted." />
      {error && <ErrorState message={error} onRetry={() => void reload()} />}
      <Card>
        <DataTable<LabOrder>
          data={data}
          loading={loading}
          rowKey={(o) => o.id}
          onRowClick={setOpen}
          initialSort={{ key: 'date', dir: 'desc' }}
          empty={{ title: 'No lab tests yet', description: 'Tests ordered by your doctor will appear here.', icon: <FlaskConical className="h-6 w-6" /> }}
          columns={[
            { key: 'test', header: 'Test', sortValue: (o) => o.test?.name ?? '', render: (o) => <span className="font-semibold text-slate-900 dark:text-white">{o.test?.name}</span> },
            { key: 'date', header: 'Ordered', sortValue: (o) => o.orderedAt, render: (o) => formatDate(o.orderedAt) },
            { key: 'doctor', header: 'Referred by', hideOnMobile: true, render: (o) => o.doctor?.user?.name ?? 'Self' },
            { key: 'status', header: 'Status', render: (o) => <LabStatusBadge status={o.status} /> },
            {
              key: 'result',
              header: 'Result',
              render: (o) => {
                if (o.status !== 'completed') return <span className="text-xs text-slate-400">Pending</span>
                const abnormal = o.results?.filter((r) => r.flag !== 'normal').length ?? 0
                return abnormal ? (
                  <span className="inline-flex items-center gap-1 text-sm font-semibold text-pulse-600">
                    <AlertTriangle className="h-4 w-4" /> {abnormal} flagged
                  </span>
                ) : (
                  <span className="text-sm font-medium text-emerald-700 dark:text-emerald-300">All normal</span>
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
