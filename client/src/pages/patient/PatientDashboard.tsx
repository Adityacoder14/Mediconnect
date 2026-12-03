import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { format, parseISO } from 'date-fns'
import { ArrowUpRight, Bot, CalendarPlus, FileText, FlaskConical, Pill, Video } from 'lucide-react'
import { Avatar } from '@/components/ui/Avatar'
import { AppointmentStatusBadge, LabStatusBadge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { EmptyState, ErrorState } from '@/components/ui/EmptyState'
import { MonitorStrip } from '@/components/ui/MonitorStrip'
import { PageHeader } from '@/components/ui/PageHeader'
import { ProgressBar } from '@/components/ui/ProgressBar'
import { VitalsChart } from '@/components/shared/VitalsChart'
import { useAuth } from '@/context/AuthContext'
import { useApi } from '@/hooks/useApi'
import { useRealtime } from '@/hooks/useRealtime'
import { appointmentService } from '@/services/appointment.service'
import { billingService } from '@/services/billing.service'
import { medicineIntakeService } from '@/services/clinical.service'
import { patientService } from '@/services/people.service'
import { formatCurrency, formatDate, formatDay, formatTime, todayStr } from '@/utils/format'
import { dosePlan, isMedicineActive, weeklyDue } from '@/utils/medicine'

function greeting(): string {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
}

export default function PatientDashboard() {
  const { user } = useAuth()
  const record = useApi(() => patientService.myRecord(), [])
  const upcoming = useApi(() => appointmentService.list({ from: todayStr(), status: 'confirmed,checked_in,in_consultation', sort: 'asc' }), [])
  const bills = useApi(() => billingService.list({ status: 'unpaid' }), [])
  const intakes = useApi(() => medicineIntakeService.list(todayStr(), todayStr()), [])

  useRealtime(['appointments:changed', 'records:changed', 'invoices:changed', 'lab:changed', 'queue:updated'], () => {
    void record.reload(true)
    void upcoming.reload(true)
    void bills.reload(true)
  })

  const r = record.data
  const latestBp = r?.vitals.find((v) => v.bpSystolic)
  const next = upcoming.data?.[0]
  const unpaidTotal = bills.data?.reduce((s, b) => s + b.total, 0) ?? 0

  const todaysDoses = useMemo(() => {
    if (!r) return { total: 0, taken: 0 }
    const now = new Date()
    let total = 0
    for (const rx of r.prescriptions) {
      for (const med of rx.medicines) {
        if (!isMedicineActive(rx, med, now)) continue
        const plan = dosePlan(med.frequency)
        if (plan.asNeeded || (plan.weekly && !weeklyDue(rx, now))) continue
        total += plan.slots.length
      }
    }
    return { total, taken: intakes.data?.length ?? 0 }
  }, [r, intakes.data])

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${greeting()}, ${user?.name.split(' ')[0]}`}
        description={format(new Date(), 'EEEE, d MMMM yyyy')}
        actions={
          <Link to="/patient/book">
            <Button icon={<CalendarPlus className="h-4 w-4" />}>Book appointment</Button>
          </Link>
        }
      />

      <MonitorStrip
        title="Your health at a glance"
        loading={record.loading && !r}
        readings={[
          {
            label: 'Next appointment',
            value: next ? `${formatDay(next.date)}` : 'None',
            sub: next ? `${formatTime(next.time)} with ${next.doctor?.user?.name}` : 'Book when you need one',
          },
          { label: 'Medicines today', value: `${Math.min(todaysDoses.taken, todaysDoses.total)}/${todaysDoses.total}`, sub: 'doses taken' },
          { label: 'Latest blood pressure', value: latestBp ? `${latestBp.bpSystolic}/${latestBp.bpDiastolic}` : '-', sub: latestBp ? `mmHg, ${formatDate(latestBp.recordedAt)}` : 'No readings yet' },
          { label: 'Amount due', value: formatCurrency(unpaidTotal), sub: `${bills.data?.length ?? 0} unpaid bill(s)`, tone: unpaidTotal > 0 ? 'alert' : 'normal' },
        ]}
      />

      {record.error && <ErrorState message={record.error} onRetry={() => void record.reload()} />}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title="Upcoming appointments"
            action={
              <Link to="/patient/appointments" className="text-sm font-semibold text-brand-700 hover:underline dark:text-brand-300">
                View all
              </Link>
            }
          />
          {upcoming.data && upcoming.data.length === 0 ? (
            <EmptyState title="No upcoming appointments" description="Book a visit or a video consultation with any of our doctors." action={<Link to="/patient/book"><Button size="sm">Book now</Button></Link>} />
          ) : (
            <ul className="divide-y divide-line dark:divide-night-700">
              {(upcoming.data ?? []).slice(0, 4).map((a) => (
                <li key={a.id} className="flex flex-wrap items-center gap-4 px-5 py-4">
                  <div className="w-16 shrink-0 rounded-xl bg-paper py-2 text-center dark:bg-night-900">
                    <p className="text-[11px] font-medium text-slate-500">{format(parseISO(a.date), 'MMM')}</p>
                    <p className="num text-xl font-bold text-slate-900 dark:text-white">{format(parseISO(a.date), 'd')}</p>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-slate-900 dark:text-white">{a.doctor?.user?.name}</p>
                    <p className="text-sm text-slate-500">
                      {a.doctor?.specialization}, {formatDay(a.date)} at {formatTime(a.time)}
                      {a.type === 'video' ? ', video' : `, room ${a.doctor?.room}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {a.tokenNumber && a.status === 'checked_in' && <span className="num rounded-lg bg-violet-50 px-2 py-1 text-xs font-bold text-violet-800 dark:bg-violet-500/15 dark:text-violet-200">Token {a.tokenNumber}</span>}
                    <AppointmentStatusBadge status={a.status} />
                    {a.type === 'video' && a.date === todayStr() && a.meetingLink && (
                      <a href={a.meetingLink} target="_blank" rel="noreferrer">
                        <Button size="sm" icon={<Video className="h-4 w-4" />}>
                          Join
                        </Button>
                      </a>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <div className="space-y-6">
          <Card className="overflow-hidden">
            <div className="bg-brand-50 p-5 dark:bg-brand-500/10">
              <Bot className="h-7 w-7 text-brand-700 dark:text-brand-300" />
              <p className="mt-3 font-semibold text-slate-900 dark:text-white">Not feeling well?</p>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">Describe your symptoms. The AI checker suggests possible causes and the right specialist to see.</p>
              <Link to="/patient/symptom-checker" className="mt-4 inline-block">
                <Button size="sm">Check my symptoms</Button>
              </Link>
            </div>
          </Card>
          <Card className="p-5">
            <div className="flex items-center justify-between">
              <p className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
                <Pill className="h-4 w-4 text-brand-600" /> Today's medicines
              </p>
              <Link to="/patient/medicines" className="text-sm font-semibold text-brand-700 hover:underline dark:text-brand-300">
                Open
              </Link>
            </div>
            <ProgressBar className="mt-4" value={todaysDoses.total ? (todaysDoses.taken / todaysDoses.total) * 100 : 0} tone="success" label="Doses taken today" />
            <p className="mt-2 text-sm text-slate-500">
              {todaysDoses.total ? `${Math.min(todaysDoses.taken, todaysDoses.total)} of ${todaysDoses.total} doses taken` : 'No medicines scheduled today'}
            </p>
          </Card>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Blood pressure trend" description="Clinic and home readings" action={<Link to="/patient/health" className="text-sm font-semibold text-brand-700 hover:underline dark:text-brand-300">Add reading</Link>} />
          <div className="p-4">{r ? <VitalsChart vitals={r.vitals} metric="bp" height={230} /> : null}</div>
        </Card>
        <Card>
          <CardHeader title="Recent reports and prescriptions" />
          <ul className="divide-y divide-line dark:divide-night-700">
            {r?.labOrders.slice(0, 3).map((o) => {
              const abnormal = o.results?.filter((x) => x.flag !== 'normal').length ?? 0
              return (
                <li key={o.id}>
                  <Link to="/patient/lab-reports" className="flex items-center gap-3 px-5 py-3 hover:bg-slate-50 dark:hover:bg-night-700/50">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-50 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300">
                      <FlaskConical className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-slate-900 dark:text-white">{o.test?.name}</span>
                      <span className="block text-xs text-slate-500">
                        {formatDate(o.orderedAt)}
                        {abnormal ? <span className="font-semibold text-pulse-600">, {abnormal} outside normal range</span> : ''}
                      </span>
                    </span>
                    <LabStatusBadge status={o.status} />
                  </Link>
                </li>
              )
            })}
            {r?.prescriptions.slice(0, 2).map((rx) => (
              <li key={rx.id}>
                <Link to="/patient/prescriptions" className="flex items-center gap-3 px-5 py-3 hover:bg-slate-50 dark:hover:bg-night-700/50">
                  <Avatar name={rx.doctor?.user?.name ?? ''} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-slate-900 dark:text-white">{rx.diagnosis}</span>
                    <span className="block text-xs text-slate-500">
                      {rx.code}, {rx.doctor?.user?.name}, {formatDate(rx.createdAt)}
                    </span>
                  </span>
                  <FileText className="h-4 w-4 text-slate-400" />
                </Link>
              </li>
            ))}
          </ul>
          <div className="border-t border-line px-5 py-3 dark:border-night-700">
            <Link to="/patient/records" className="inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:underline dark:text-brand-300">
              Full medical record <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
        </Card>
      </div>
    </div>
  )
}
