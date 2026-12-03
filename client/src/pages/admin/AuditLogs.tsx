import { useState } from 'react'
import { Download, ScrollText } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable } from '@/components/ui/DataTable'
import { ErrorState } from '@/components/ui/EmptyState'
import { PageHeader } from '@/components/ui/PageHeader'
import { SearchInput } from '@/components/ui/SearchInput'
import { Tabs } from '@/components/ui/Tabs'
import { ROLE_LABELS } from '@/config/constants'
import { useApi } from '@/hooks/useApi'
import { useDebounce } from '@/hooks/useDebounce'
import { analyticsService } from '@/services/misc.service'
import type { AuditLog, Role } from '@/types'
import { exportCsv } from '@/utils/csv'
import { formatDateTime } from '@/utils/format'

export default function AuditLogs() {
  const [role, setRole] = useState('all')
  const [q, setQ] = useState('')
  const debounced = useDebounce(q)
  const { data, loading, error, reload } = useApi(() => analyticsService.auditLogs({ role: role === 'all' ? undefined : role, q: debounced || undefined }), [role, debounced])

  return (
    <div>
      <PageHeader
        title="Audit log"
        description="Who did what and when: logins, bookings, prescriptions, lab results, payments and settings changes."
        actions={
          <Button
            variant="outline"
            icon={<Download className="h-4 w-4" />}
            disabled={!data?.length}
            onClick={() =>
              exportCsv('audit-log', data ?? [], [
                { header: 'Time', value: (l) => l.createdAt },
                { header: 'User', value: (l) => l.userName },
                { header: 'Role', value: (l) => l.role },
                { header: 'Action', value: (l) => l.action },
                { header: 'Entity', value: (l) => l.entity },
                { header: 'Details', value: (l) => l.details },
              ])
            }
          >
            Export CSV
          </Button>
        }
      />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Tabs value={role} onChange={setRole} tabs={[{ id: 'all', label: 'Everyone' }, ...(['admin', 'doctor', 'receptionist', 'lab', 'patient'] as Role[]).map((r) => ({ id: r, label: ROLE_LABELS[r] }))]} />
        <SearchInput className="ml-auto w-full max-w-xs" value={q} onChange={setQ} placeholder="Search actions and details" />
      </div>
      {error && <ErrorState message={error} onRetry={() => void reload()} />}
      <Card>
        <DataTable<AuditLog>
          data={data}
          loading={loading}
          rowKey={(l) => l.id}
          pageSize={15}
          empty={{ title: 'No activity found', icon: <ScrollText className="h-6 w-6" /> }}
          columns={[
            { key: 'time', header: 'Time', sortValue: (l) => l.createdAt, render: (l) => <span className="num text-sm whitespace-nowrap">{formatDateTime(l.createdAt)}</span> },
            {
              key: 'user',
              header: 'User',
              sortValue: (l) => l.userName,
              render: (l) => (
                <div>
                  <p className="font-medium text-slate-900 dark:text-white">{l.userName}</p>
                  <Badge tone="neutral">{l.role === 'system' ? 'System' : ROLE_LABELS[l.role]}</Badge>
                </div>
              ),
            },
            { key: 'action', header: 'Action', sortValue: (l) => l.action, render: (l) => <span className="font-semibold">{l.action}</span> },
            { key: 'details', header: 'Details', render: (l) => <span className="line-clamp-2 text-sm text-slate-600 dark:text-slate-300">{l.details}</span> },
          ]}
        />
      </Card>
    </div>
  )
}
