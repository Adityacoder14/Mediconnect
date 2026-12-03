import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { addDays, format, parseISO } from 'date-fns'
import { Bot, ChevronLeft, ChevronRight, Video } from 'lucide-react'
import toast from 'react-hot-toast'
import { AppointmentStatusBadge, Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable } from '@/components/ui/DataTable'
import { ErrorState } from '@/components/ui/EmptyState'
import { PageHeader } from '@/components/ui/PageHeader'
import { SearchInput } from '@/components/ui/SearchInput'
import { Tabs } from '@/components/ui/Tabs'
import { useApi } from '@/hooks/useApi'
import { useRealtime } from '@/hooks/useRealtime'
import { appointmentService } from '@/services/appointment.service'
import type { Appointment } from '@/types'
import { getErrorMessage } from '@/utils/errors'
import { ageFromDob, formatDay, formatTime, todayStr } from '@/utils/format'

export default function DoctorAppointments() {
  const navigate = useNavigate()
  const [date, setDate] = useState(todayStr())
  const [mode, setMode] = useState<'day' | 'upcoming'>('day')
  const [status, setStatus] = useState('all')
  const [q, setQ] = useState('')
  const { data, loading, error, reload } = useApi(
    () => (mode === 'day' ? appointmentService.list({ date, sort: 'asc' }) : appointmentService.list({ from: todayStr(), status: 'confirmed,checked_in', sort: 'asc' })),
    [date, mode],
  )
  useRealtime(['appointments:changed', 'queue:updated'], () => void reload(true))

  const list = (data ?? []).filter((a) => (status === 'all' || a.status === status) && (!q || a.patient?.user?.name.toLowerCase().includes(q.toLowerCase()) || a.code.toLowerCase().includes(q.toLowerCase())))
  const count = (s: string) => (data ?? []).filter((a) => a.status === s).length

  const open = async (a: Appointment) => {
    if (a.status === 'completed' || a.status === 'cancelled' || a.status === 'no_show') {
      navigate(`/doctor/patients/${a.patientId}`)
      return
    }
    try {
      if (a.status === 'checked_in' || (a.status === 'confirmed' && a.type === 'video')) await appointmentService.setStatus(a.id, 'in_consultation')
      navigate(`/doctor/consultation/${a.id}`)
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  return (
    <div>
      <PageHeader title="Appointments" description="Your bookings by day. Open a checked-in patient to start the consultation." />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="inline-flex rounded-xl bg-white p-1 ring-1 ring-line dark:bg-night-800 dark:ring-night-600">
          <button type="button" onClick={() => setMode('day')} className={`rounded-lg px-3 py-1.5 text-sm font-medium ${mode === 'day' ? 'bg-brand-700 text-white dark:bg-brand-500 dark:text-brand-950' : 'text-slate-600 dark:text-slate-300'}`}>
            By day
          </button>
          <button type="button" onClick={() => setMode('upcoming')} className={`rounded-lg px-3 py-1.5 text-sm font-medium ${mode === 'upcoming' ? 'bg-brand-700 text-white dark:bg-brand-500 dark:text-brand-950' : 'text-slate-600 dark:text-slate-300'}`}>
            All upcoming
          </button>
        </div>
        {mode === 'day' && (
          <div className="flex items-center gap-1">
            <Button variant="outline" size="icon" aria-label="Previous day" onClick={() => setDate(format(addDays(parseISO(date), -1), 'yyyy-MM-dd'))}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <input type="date" className="field h-9 w-auto py-0" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} aria-label="Date" />
            <Button variant="outline" size="icon" aria-label="Next day" onClick={() => setDate(format(addDays(parseISO(date), 1), 'yyyy-MM-dd'))}>
              <ChevronRight className="h-4 w-4" />
            </Button>
            {date !== todayStr() && (
              <Button variant="ghost" size="sm" onClick={() => setDate(todayStr())}>
                Today
              </Button>
            )}
          </div>
        )}
        <SearchInput className="ml-auto w-full max-w-xs" value={q} onChange={setQ} placeholder="Search patient or booking ID" />
      </div>
      <Tabs
        className="mb-4"
        value={status}
        onChange={setStatus}
        tabs={[
          { id: 'all', label: 'All', count: data?.length ?? 0 },
          { id: 'checked_in', label: 'Waiting', count: count('checked_in') },
          { id: 'confirmed', label: 'Booked', count: count('confirmed') },
          { id: 'completed', label: 'Completed', count: count('completed') },
          { id: 'cancelled', label: 'Cancelled', count: count('cancelled') },
        ]}
      />
      {error && <ErrorState message={error} onRetry={() => void reload()} />}
      <Card>
        <DataTable<Appointment>
          data={list}
          loading={loading}
          rowKey={(a) => a.id}
          pageSize={12}
          onRowClick={(a) => void open(a)}
          empty={{ title: mode === 'day' ? `No appointments on ${formatDay(date)}` : 'No upcoming appointments' }}
          columns={[
            { key: 'time', header: mode === 'day' ? 'Time' : 'When', sortValue: (a) => a.date + a.time, render: (a) => <span className="num font-semibold">{mode === 'day' ? formatTime(a.time) : `${formatDay(a.date)}, ${formatTime(a.time)}`}</span> },
            { key: 'token', header: 'Token', hideOnMobile: true, render: (a) => (a.tokenNumber ? <span className="num font-bold">{a.tokenNumber}</span> : '-') },
            {
              key: 'patient',
              header: 'Patient',
              sortValue: (a) => a.patient?.user?.name ?? '',
              render: (a) => (
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white">{a.patient?.user?.name}</p>
                  <p className="text-xs text-slate-500">
                    {a.patient?.code}, {ageFromDob(a.patient?.dob) ?? '-'} yrs
                  </p>
                </div>
              ),
            },
            {
              key: 'reason',
              header: 'Reason',
              hideOnMobile: true,
              render: (a) => (
                <div className="max-w-xs">
                  <p className="line-clamp-1 text-slate-600 dark:text-slate-300">{a.reason}</p>
                  {a.aiAssessment && (
                    <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-brand-700 dark:text-brand-300">
                      <Bot className="h-3 w-3" /> AI: {a.aiAssessment.topCondition} ({a.aiAssessment.probability}%)
                    </p>
                  )}
                </div>
              ),
            },
            { key: 'type', header: 'Type', render: (a) => (a.type === 'video' ? <Badge tone="brand"><Video className="h-3 w-3" /> Video</Badge> : <span className="text-sm text-slate-500">Clinic</span>) },
            { key: 'status', header: 'Status', render: (a) => <AppointmentStatusBadge status={a.status} /> },
          ]}
        />
      </Card>
    </div>
  )
}
