import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { format } from 'date-fns'
import { Bot, CalendarClock, FilePlus2, Play, ScanText, Star, Video } from 'lucide-react'
import toast from 'react-hot-toast'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Avatar } from '@/components/ui/Avatar'
import { AppointmentStatusBadge, Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { MonitorStrip } from '@/components/ui/MonitorStrip'
import { PageHeader } from '@/components/ui/PageHeader'
import { RatingStars } from '@/components/shared/RatingStars'
import { useAuth } from '@/context/AuthContext'
import { useTheme } from '@/context/ThemeContext'
import { useApi } from '@/hooks/useApi'
import { useRealtime } from '@/hooks/useRealtime'
import { appointmentService } from '@/services/appointment.service'
import { analyticsService } from '@/services/misc.service'
import type { Appointment } from '@/types'
import { cn } from '@/utils/cn'
import { getErrorMessage } from '@/utils/errors'
import { ageFromDob, formatTime, genderLabel, timeAgo, todayStr } from '@/utils/format'

function PatientLine({ a }: { a: Appointment }) {
  const age = ageFromDob(a.patient?.dob)
  return (
    <span className="min-w-0 flex-1">
      <span className="block truncate font-semibold text-slate-900 dark:text-white">{a.patient?.user?.name}</span>
      <span className="block truncate text-xs text-slate-500">
        {age !== null ? `${age} yrs, ` : ''}
        {genderLabel(a.patient?.gender)}, {a.reason}
      </span>
    </span>
  )
}

export default function DoctorDashboard() {
  const { user } = useAuth()
  const { isDark } = useTheme()
  const navigate = useNavigate()
  const today = useApi(() => appointmentService.list({ date: todayStr(), sort: 'asc' }), [])
  const stats = useApi(() => analyticsService.doctor(), [])
  const [starting, setStarting] = useState<string | null>(null)

  useRealtime(['queue:updated', 'appointments:changed'], () => {
    void today.reload(true)
    void stats.reload(true)
  })

  const list = today.data ?? []
  const current = list.find((a) => a.status === 'in_consultation')
  const waiting = list.filter((a) => a.status === 'checked_in').sort((a, b) => (a.tokenNumber ?? 0) - (b.tokenNumber ?? 0))
  const videoToday = list.filter((a) => a.type === 'video' && a.status === 'confirmed')
  const s = stats.data

  const start = async (a: Appointment) => {
    setStarting(a.id)
    try {
      if (a.status !== 'in_consultation') await appointmentService.setStatus(a.id, 'in_consultation')
      if (a.type === 'video' && a.meetingLink) window.open(a.meetingLink, '_blank', 'noopener')
      navigate(`/doctor/consultation/${a.id}`)
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setStarting(null)
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Hello, ${user?.name}`}
        description={`${format(new Date(), 'EEEE, d MMMM')}. Patients checked in at reception appear in your queue instantly.`}
        actions={
          <>
            <Link to="/doctor/ocr">
              <Button variant="outline" icon={<ScanText className="h-4 w-4" />}>
                Scan prescription
              </Button>
            </Link>
            <Link to="/doctor/prescriptions/new">
              <Button icon={<FilePlus2 className="h-4 w-4" />}>Write prescription</Button>
            </Link>
          </>
        }
      />

      <MonitorStrip
        title="Today's clinic"
        loading={stats.loading && !s}
        readings={[
          { label: 'Waiting', value: s?.today.waiting ?? 0, sub: waiting[0] ? `Next: token ${waiting[0].tokenNumber}` : 'Nobody waiting', tone: (s?.today.waiting ?? 0) > 3 ? 'alert' : 'normal' },
          { label: 'In consultation', value: current ? `Token ${current.tokenNumber ?? '-'}` : 'Free', sub: current?.patient?.user?.name ?? 'Call the next patient' },
          { label: 'Seen today', value: s?.today.completed ?? 0, sub: `of ${s?.today.total ?? 0} booked` },
          { label: 'Still to arrive', value: s?.today.remaining ?? 0, sub: `${videoToday.length} video consult(s)` },
        ]}
      />

      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          {current && (
            <Card className="border-amber-300 bg-amber-50/60 dark:border-amber-500/40 dark:bg-amber-500/5">
              <div className="flex flex-wrap items-center gap-4 p-5">
                <Avatar name={current.patient?.user?.name ?? ''} size="md" />
                <PatientLine a={current} />
                <Badge tone="warning">In consultation, token {current.tokenNumber}</Badge>
                <Button onClick={() => navigate(`/doctor/consultation/${current.id}`)}>Continue consultation</Button>
              </div>
            </Card>
          )}

          <Card>
            <CardHeader title="Waiting room" description="Ordered by token number" action={<Badge tone="violet">{waiting.length} waiting</Badge>} />
            {waiting.length === 0 ? (
              <EmptyState title="Nobody is waiting" description="When reception checks a patient in, they appear here with a token number." />
            ) : (
              <ul className="divide-y divide-line dark:divide-night-700">
                {waiting.map((a, i) => (
                  <li key={a.id} className={cn('flex flex-wrap items-center gap-4 px-5 py-4', i === 0 && 'bg-brand-50/50 dark:bg-brand-500/5')}>
                    <span className="num flex h-11 w-11 items-center justify-center rounded-xl bg-brand-950 text-lg font-bold text-[#c8f5e9]">{a.tokenNumber}</span>
                    <PatientLine a={a} />
                    {a.aiAssessment && (
                      <Badge tone="brand">
                        <Bot className="h-3 w-3" /> AI: {a.aiAssessment.topCondition}
                      </Badge>
                    )}
                    <span className="text-xs text-slate-500">Waiting {a.checkedInAt ? timeAgo(a.checkedInAt).replace(' ago', '') : ''}</span>
                    <Button size="sm" variant={i === 0 ? 'primary' : 'outline'} icon={<Play className="h-4 w-4" />} loading={starting === a.id} disabled={Boolean(current)} onClick={() => void start(a)} title={current ? 'Finish the current consultation first' : undefined}>
                      {i === 0 ? 'Call next' : 'Start'}
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {videoToday.length > 0 && (
            <Card>
              <CardHeader title="Video consultations today" icon={<Video className="h-5 w-5" />} />
              <ul className="divide-y divide-line dark:divide-night-700">
                {videoToday.map((a) => (
                  <li key={a.id} className="flex flex-wrap items-center gap-4 px-5 py-4">
                    <span className="num w-20 shrink-0 font-semibold text-slate-900 dark:text-white">{formatTime(a.time)}</span>
                    <PatientLine a={a} />
                    <Button size="sm" icon={<Video className="h-4 w-4" />} loading={starting === a.id} disabled={Boolean(current)} onClick={() => void start(a)}>
                      Start video consult
                    </Button>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          <Card>
            <CardHeader title="Patients seen this week" />
            <div className="h-56 p-4">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={s?.weekTrend ?? []} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke={isDark ? '#1c363c' : '#e5ebeb'} />
                  <XAxis dataKey="day" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: isDark ? '#7b9399' : '#64748b' }} />
                  <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: isDark ? '#7b9399' : '#64748b' }} />
                  <Tooltip cursor={{ fill: isDark ? '#1c363c' : '#ecf8f5' }} contentStyle={{ borderRadius: 12, fontSize: 12, background: isDark ? '#13272c' : '#fff', border: '1px solid #dfe7e7' }} formatter={(v) => [`${v} patients`, 'Seen']} />
                  <Bar dataKey="count" fill={isDark ? '#3aae98' : '#0f7566'} radius={[4, 4, 0, 0]} maxBarSize={24} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Today's schedule" icon={<CalendarClock className="h-5 w-5" />} action={<Link to="/doctor/appointments" className="text-sm font-semibold text-brand-700 hover:underline dark:text-brand-300">All</Link>} />
            {list.length === 0 ? (
              <EmptyState title="No appointments today" />
            ) : (
              <ul className="divide-y divide-line dark:divide-night-700">
                {list.map((a) => (
                  <li key={a.id} className={cn('flex items-center gap-3 px-5 py-3', a.status === 'cancelled' && 'opacity-50')}>
                    <span className="num w-16 shrink-0 text-sm font-semibold text-slate-700 dark:text-slate-200">{formatTime(a.time)}</span>
                    <span className="min-w-0 flex-1 truncate text-sm text-slate-800 dark:text-slate-100">
                      {a.patient?.user?.name}
                      {a.type === 'video' && <Video className="ml-1 inline h-3.5 w-3.5 text-brand-600" aria-label="Video" />}
                    </span>
                    <AppointmentStatusBadge status={a.status} />
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card className="p-5">
            <p className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Star className="h-4 w-4 text-amber-500" /> Patient rating
            </p>
            <div className="mt-2 flex items-center gap-3">
              <p className="num text-3xl font-bold text-slate-900 dark:text-white">{s?.rating.toFixed(1) ?? '-'}</p>
              <div>
                <RatingStars value={s?.rating ?? 0} />
                <p className="text-xs text-slate-500">from {s?.ratingCount ?? 0} reviews</p>
              </div>
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-xl bg-paper p-3 dark:bg-night-900">
                <dt className="text-xs text-slate-500">Patients treated</dt>
                <dd className="num text-xl font-bold">{s?.patientsSeen ?? '-'}</dd>
              </div>
              <Link to="/doctor/lab-results" className="rounded-xl bg-paper p-3 hover:bg-brand-50 dark:bg-night-900 dark:hover:bg-night-700">
                <dt className="text-xs text-slate-500">Lab tests pending</dt>
                <dd className="num text-xl font-bold">{s?.pendingLabResults ?? '-'}</dd>
              </Link>
            </dl>
          </Card>
        </div>
      </div>
    </div>
  )
}
