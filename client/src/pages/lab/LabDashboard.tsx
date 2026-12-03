import { Link } from 'react-router-dom'
import { format } from 'date-fns'
import { ArrowRight, FlaskConical } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Badge, LabStatusBadge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { MonitorStrip } from '@/components/ui/MonitorStrip'
import { PageHeader } from '@/components/ui/PageHeader'
import { useTheme } from '@/context/ThemeContext'
import { useApi } from '@/hooks/useApi'
import { useRealtime } from '@/hooks/useRealtime'
import { labService } from '@/services/lab.service'
import { analyticsService } from '@/services/misc.service'
import { timeAgo } from '@/utils/format'

export default function LabDashboard() {
  const { isDark } = useTheme()
  const stats = useApi(() => analyticsService.lab(), [])
  const pending = useApi(() => labService.orders({ status: 'ordered,sample_collected,processing' }), [])
  useRealtime(['lab:changed'], () => {
    void stats.reload(true)
    void pending.reload(true)
  })
  const s = stats.data
  const workload = s ? s.byStatus.ordered + s.byStatus.sample_collected + s.byStatus.processing : 0

  return (
    <div className="space-y-6">
      <PageHeader
        title="Laboratory"
        description={format(new Date(), 'EEEE, d MMMM yyyy')}
        actions={
          <Link to="/lab/orders">
            <Button icon={<FlaskConical className="h-4 w-4" />}>Open test orders</Button>
          </Link>
        }
      />
      <MonitorStrip
        title="Lab workload"
        loading={stats.loading && !s}
        readings={[
          { label: 'Pending tests', value: workload, sub: `${s?.byStatus.ordered ?? 0} samples to collect` },
          { label: 'Urgent', value: s?.urgentPending ?? 0, sub: 'waiting for results', tone: (s?.urgentPending ?? 0) > 0 ? 'alert' : 'normal' },
          { label: 'Reported today', value: s?.completedToday ?? 0, sub: 'reports released' },
          { label: 'Average turnaround', value: `${s?.avgTurnaroundHours ?? 0} h`, sub: 'order to report, last 30 days' },
        ]}
      />
      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <Card>
          <CardHeader title="Work queue" description="Urgent first, then oldest first" action={<Link to="/lab/orders" className="inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:underline dark:text-brand-300">All orders <ArrowRight className="h-4 w-4" /></Link>} />
          {pending.data?.length ? (
            <ul className="divide-y divide-line dark:divide-night-700">
              {pending.data.slice(0, 10).map((o) => (
                <li key={o.id} className="flex flex-wrap items-center gap-3 px-5 py-3.5">
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="font-semibold text-slate-900 dark:text-white">{o.test?.name}</span>
                      {o.priority === 'urgent' && <Badge tone="danger">Urgent</Badge>}
                    </span>
                    <span className="block text-xs text-slate-500">
                      {o.patient?.user?.name}, {o.code}, ordered {timeAgo(o.orderedAt)}
                    </span>
                  </span>
                  <LabStatusBadge status={o.status} />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="No pending tests" description="New orders from doctors appear here instantly." />
          )}
        </Card>
        <Card>
          <CardHeader title="Tests ordered this week" description="By category" />
          <div className="h-72 p-4">
            {s?.byCategory.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={s.byCategory} layout="vertical" margin={{ top: 0, right: 16, left: 8, bottom: 0 }}>
                  <CartesianGrid horizontal={false} stroke={isDark ? '#1c363c' : '#e5ebeb'} />
                  <XAxis type="number" allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: isDark ? '#7b9399' : '#64748b' }} />
                  <YAxis type="category" dataKey="category" width={110} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: isDark ? '#c3d1d4' : '#334155' }} />
                  <Tooltip cursor={{ fill: isDark ? '#1c363c' : '#ecf8f5' }} contentStyle={{ borderRadius: 12, fontSize: 12, background: isDark ? '#13272c' : '#fff', border: '1px solid #dfe7e7' }} formatter={(v) => [`${v} tests`, 'Ordered']} />
                  <Bar dataKey="count" fill={isDark ? '#3aae98' : '#0f7566'} radius={[0, 4, 4, 0]} maxBarSize={20} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <EmptyState title="No tests this week" />
            )}
          </div>
        </Card>
      </div>
    </div>
  )
}
