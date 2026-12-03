import { Link } from 'react-router-dom'
import { format, parseISO } from 'date-fns'
import { Activity, ArrowRight, Cpu, Database, Radio } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { RatingStars } from '@/components/shared/RatingStars'
import { Badge } from '@/components/ui/Badge'
import { Card, CardHeader } from '@/components/ui/Card'
import { ErrorState } from '@/components/ui/EmptyState'
import { MonitorStrip } from '@/components/ui/MonitorStrip'
import { PageHeader } from '@/components/ui/PageHeader'
import { APPOINTMENT_STATUS } from '@/config/constants'
import { env } from '@/config/env'
import { useTheme } from '@/context/ThemeContext'
import { useApi } from '@/hooks/useApi'
import { useRealtime } from '@/hooks/useRealtime'
import { DB_KEY } from '@/mock/db'
import { analyticsService, systemService } from '@/services/misc.service'
import { cn } from '@/utils/cn'
import { compactNumber, formatCurrency, timeAgo } from '@/utils/format'

const STATUS_COLORS: Record<string, string> = {
  completed: '#0ca30c',
  confirmed: '#2a78d6',
  checked_in: '#4a3aa7',
  in_consultation: '#eda100',
  cancelled: '#d03b3b',
  no_show: '#898781',
}

function storageUsedKb(): number {
  try {
    return Math.round((localStorage.getItem(DB_KEY)?.length ?? 0) / 1024)
  } catch {
    return 0
  }
}

export default function AdminDashboard() {
  const { isDark } = useTheme()
  const { data, loading, error, reload } = useApi(() => analyticsService.admin(), [])
  // Real backend only: live health of MongoDB, Socket.IO and the Python AI service
  const { data: status } = useApi(() => (env.useMock ? Promise.resolve(null) : systemService.status().catch(() => null)), [])
  useRealtime(['appointments:changed', 'invoices:changed', 'lab:changed'], () => void reload(true))

  const axis = isDark ? '#7b9399' : '#64748b'
  const grid = isDark ? '#1c363c' : '#e5ebeb'
  const tooltip = { borderRadius: 12, fontSize: 12, background: isDark ? '#13272c' : '#fff', border: `1px solid ${grid}` }
  const primary = isDark ? '#3aae98' : '#0f7566'
  const t = data?.totals

  return (
    <div className="space-y-6">
      <PageHeader title="Clinic overview" description={`Analytics for ${format(new Date(), 'MMMM yyyy')}. Updates as the clinic works.`} />
      {error && <ErrorState message={error} onRetry={() => void reload()} />}

      <MonitorStrip
        title="This month"
        loading={loading && !data}
        readings={[
          { label: 'Revenue collected', value: formatCurrency(t?.revenueMonth ?? 0), sub: `${formatCurrency(t?.revenueToday ?? 0)} today` },
          { label: 'Appointments', value: t?.appointmentsMonth ?? 0, sub: `${t?.appointmentsToday ?? 0} today` },
          { label: 'Registered patients', value: compactNumber(t?.patients ?? 0), sub: `${t?.doctors ?? 0} doctors, ${t?.staff ?? 0} staff` },
          { label: 'Unpaid bills', value: formatCurrency(t?.unpaidAmount ?? 0), sub: `${t?.unpaidInvoices ?? 0} invoices, ${t?.pendingLab ?? 0} lab tests pending`, tone: (t?.unpaidInvoices ?? 0) > 0 ? 'alert' : 'normal' },
        ]}
      />

      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Appointments, last 30 days" description="Booked against completed visits per day" />
          <div className="h-72 p-4">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data?.appointmentsTrend ?? []} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke={grid} />
                <XAxis dataKey="date" tickFormatter={(d: string) => format(parseISO(d), 'd MMM')} tick={{ fontSize: 11, fill: axis }} tickLine={false} axisLine={{ stroke: grid }} minTickGap={24} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: axis }} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={tooltip} labelFormatter={(d) => format(parseISO(String(d)), 'EEE, d MMM')} />
                <Legend iconType="plainline" wrapperStyle={{ fontSize: 12 }} />
                <Line type="monotone" dataKey="booked" name="Booked" stroke="#2a78d6" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="completed" name="Completed" stroke={primary} strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card>
          <CardHeader title="Revenue by month" description="Paid invoices, in ₹" />
          <div className="h-72 p-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.revenueByMonth ?? []} margin={{ top: 8, right: 8, left: -4, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke={grid} />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: axis }} tickLine={false} axisLine={{ stroke: grid }} />
                <YAxis tickFormatter={(v: number) => compactNumber(v)} tick={{ fontSize: 11, fill: axis }} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={tooltip} cursor={{ fill: isDark ? '#1c363c' : '#ecf8f5' }} formatter={(v) => [formatCurrency(Number(v)), 'Revenue']} />
                <Bar dataKey="revenue" fill={primary} radius={[4, 4, 0, 0]} maxBarSize={24} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card>
          <CardHeader title="Busiest departments" description="Appointments, last 90 days" />
          <div className="h-80 p-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={(data?.departmentLoad ?? []).slice(0, 8)} layout="vertical" margin={{ top: 0, right: 24, left: 8, bottom: 0 }}>
                <CartesianGrid horizontal={false} stroke={grid} />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: axis }} tickLine={false} axisLine={false} />
                <YAxis type="category" dataKey="department" width={118} tick={{ fontSize: 11, fill: isDark ? '#c3d1d4' : '#334155' }} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={tooltip} cursor={{ fill: isDark ? '#1c363c' : '#ecf8f5' }} formatter={(v) => [`${v} appointments`, 'Load']} />
                <Bar dataKey="count" fill={primary} radius={[0, 4, 4, 0]} maxBarSize={18} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card>
          <CardHeader title="Appointment outcomes" description="Last 30 days" />
          <ul className="space-y-3 p-5">
            {(data?.statusBreakdown ?? []).map((s) => {
              const total = data?.statusBreakdown.reduce((a, b) => a + b.count, 0) || 1
              const pct = Math.round((s.count / total) * 100)
              return (
                <li key={s.status}>
                  <div className="flex items-center justify-between text-sm">
                    <span className="inline-flex items-center gap-2 font-medium text-slate-700 dark:text-slate-200">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: STATUS_COLORS[s.status] }} />
                      {APPOINTMENT_STATUS[s.status].label}
                    </span>
                    <span className="num text-slate-500">
                      {s.count} ({pct}%)
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 rounded-full bg-slate-100 dark:bg-night-700">
                    <div className="h-2 rounded-full" style={{ width: `${pct}%`, background: STATUS_COLORS[s.status] }} />
                  </div>
                </li>
              )
            })}
          </ul>
        </Card>
        <Card>
          <CardHeader title="System status" icon={<Activity className="h-5 w-5" />} />
          <ul className="space-y-3 p-5 text-sm">
            <li className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2"><Database className="h-4 w-4 text-slate-400" /> Data source</span>
              <Badge tone={env.useMock ? 'warning' : status?.database.ok ? 'success' : 'danger'}>
                {env.useMock ? `Mock API, ${storageUsedKb()} KB` : status ? `MongoDB, ${status.database.sizeKb.toLocaleString('en-IN')} KB` : 'Express + MongoDB'}
              </Badge>
            </li>
            <li className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2"><Radio className="h-4 w-4 text-slate-400" /> Real-time</span>
              <Badge tone="success">{env.useMock ? 'Between tabs' : `Socket.IO${status ? `, ${status.realtime.connectedClients} online` : ''}`}</Badge>
            </li>
            <li className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2"><Cpu className="h-4 w-4 text-slate-400" /> AI modules</span>
              <Badge tone={env.useMock || !status || status.ai.ok ? 'success' : 'warning'}>
                {env.useMock ? 'In-browser engines' : !status ? 'FastAPI service' : status.ai.ok ? 'FastAPI online' : 'FastAPI offline (fallback)'}
              </Badge>
            </li>
            <li className="flex items-center justify-between gap-3">
              <span className="text-slate-500">Average patient rating</span>
              <span className="inline-flex items-center gap-2">
                <RatingStars value={t?.avgRating ?? 0} /> <span className="num font-semibold">{t?.avgRating ?? '-'}</span>
              </span>
            </li>
          </ul>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.2fr_1fr]">
        <Card>
          <CardHeader title="Top doctors" description="Last 30 days" action={<Link to="/admin/doctors" className="inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:underline dark:text-brand-300">Doctors <ArrowRight className="h-4 w-4" /></Link>} />
          <div className="scrollbar-thin overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead className="text-xs text-slate-500">
                <tr>
                  <th className="px-5 py-2.5 font-semibold">Doctor</th>
                  <th className="px-5 py-2.5 text-right font-semibold">Visits</th>
                  <th className="px-5 py-2.5 text-right font-semibold">Revenue</th>
                  <th className="px-5 py-2.5 font-semibold">Rating</th>
                </tr>
              </thead>
              <tbody>
                {(data?.topDoctors ?? []).map((d) => (
                  <tr key={d.doctorId} className="border-t border-line dark:border-night-700">
                    <td className="px-5 py-3">
                      <p className="font-semibold text-slate-900 dark:text-white">{d.name}</p>
                      <p className="text-xs text-slate-500">{d.specialization}</p>
                    </td>
                    <td className="num px-5 py-3 text-right">{d.appointments}</td>
                    <td className="num px-5 py-3 text-right">{formatCurrency(d.revenue)}</td>
                    <td className="px-5 py-3">
                      <RatingStars value={d.rating} showValue />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
        <Card>
          <CardHeader title="Recent activity" action={<Link to="/admin/audit-logs" className="inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:underline dark:text-brand-300">Audit log <ArrowRight className="h-4 w-4" /></Link>} />
          <ul className="divide-y divide-line dark:divide-night-700">
            {(data?.recentActivity ?? []).map((l) => (
              <li key={l.id} className="px-5 py-3">
                <p className="text-sm">
                  <span className="font-semibold text-slate-900 dark:text-white">{l.userName}</span> <span className="text-slate-600 dark:text-slate-300">{l.action.toLowerCase()}</span>
                </p>
                <p className={cn('mt-0.5 line-clamp-1 text-xs text-slate-500')}>
                  {l.details}, {timeAgo(l.createdAt)}
                </p>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  )
}
