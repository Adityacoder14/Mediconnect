import { useState } from 'react'
import { addDays, format, parseISO } from 'date-fns'
import { CalendarClock, CalendarPlus, ChevronLeft, ChevronRight, Download, LogIn, Video, XCircle } from 'lucide-react'
import toast from 'react-hot-toast'
import { BookForPatientModal } from '@/components/shared/BookForPatientModal'
import { CancelAppointmentModal, RescheduleModal } from '@/components/shared/AppointmentModals'
import { AppointmentStatusBadge, Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable } from '@/components/ui/DataTable'
import { ErrorState } from '@/components/ui/EmptyState'
import { Select } from '@/components/ui/Field'
import { PageHeader } from '@/components/ui/PageHeader'
import { SearchInput } from '@/components/ui/SearchInput'
import { Tabs } from '@/components/ui/Tabs'
import { APPOINTMENT_STATUS } from '@/config/constants'
import { useApi } from '@/hooks/useApi'
import { useRealtime } from '@/hooks/useRealtime'
import { appointmentService } from '@/services/appointment.service'
import { doctorService } from '@/services/people.service'
import type { Appointment } from '@/types'
import { exportCsv } from '@/utils/csv'
import { getErrorMessage } from '@/utils/errors'
import { formatTime, todayStr } from '@/utils/format'

export default function ReceptionAppointments() {
  const [date, setDate] = useState(todayStr())
  const [doctorId, setDoctorId] = useState('')
  const [status, setStatus] = useState('all')
  const [q, setQ] = useState('')
  const doctors = useApi(() => doctorService.list(), [])
  const { data, loading, error, reload } = useApi(() => appointmentService.list({ date, doctorId: doctorId || undefined, sort: 'asc' }), [date, doctorId])
  const [bookOpen, setBookOpen] = useState(false)
  const [cancelling, setCancelling] = useState<Appointment | null>(null)
  const [rescheduling, setRescheduling] = useState<Appointment | null>(null)
  useRealtime(['appointments:changed', 'queue:updated'], () => void reload(true))

  const rows = (data ?? []).filter((a) => (status === 'all' || a.status === status) && (!q || a.patient?.user?.name.toLowerCase().includes(q.toLowerCase()) || a.code.toLowerCase().includes(q.toLowerCase())))
  const count = (s: string) => (data ?? []).filter((a) => a.status === s).length

  const checkIn = async (a: Appointment) => {
    try {
      const u = await appointmentService.setStatus(a.id, 'checked_in')
      toast.success(`Token ${u.tokenNumber} for ${a.patient?.user?.name}`)
      void reload(true)
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  return (
    <div>
      <PageHeader
        title="Appointments"
        description="Book, check in, reschedule or cancel appointments for any doctor."
        actions={
          <>
            <Button
              variant="outline"
              icon={<Download className="h-4 w-4" />}
              onClick={() =>
                exportCsv(`appointments-${date}`, rows, [
                  { header: 'Booking ID', value: (a) => a.code },
                  { header: 'Time', value: (a) => a.time },
                  { header: 'Patient', value: (a) => a.patient?.user?.name },
                  { header: 'Phone', value: (a) => a.patient?.user?.phone },
                  { header: 'Doctor', value: (a) => a.doctor?.user?.name },
                  { header: 'Type', value: (a) => a.type },
                  { header: 'Status', value: (a) => APPOINTMENT_STATUS[a.status].label },
                  { header: 'Token', value: (a) => a.tokenNumber },
                ])
              }
            >
              Export
            </Button>
            <Button icon={<CalendarPlus className="h-4 w-4" />} onClick={() => setBookOpen(true)}>
              New appointment
            </Button>
          </>
        }
      />
      <div className="mb-4 flex flex-wrap items-center gap-3">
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
        <Select wrapperClassName="w-64" value={doctorId} onChange={(e) => setDoctorId(e.target.value)} placeholder="All doctors" options={(doctors.data ?? []).map((d) => ({ value: d.id, label: d.user?.name ?? '' }))} aria-label="Doctor" />
        <SearchInput className="ml-auto w-full max-w-xs" value={q} onChange={setQ} placeholder="Search patient or booking ID" />
      </div>
      <Tabs
        className="mb-4"
        value={status}
        onChange={setStatus}
        tabs={[
          { id: 'all', label: 'All', count: data?.length ?? 0 },
          { id: 'confirmed', label: 'To arrive', count: count('confirmed') },
          { id: 'checked_in', label: 'Waiting', count: count('checked_in') },
          { id: 'in_consultation', label: 'With doctor', count: count('in_consultation') },
          { id: 'completed', label: 'Done', count: count('completed') },
          { id: 'cancelled', label: 'Cancelled', count: count('cancelled') },
        ]}
      />
      {error && <ErrorState message={error} onRetry={() => void reload()} />}
      <Card>
        <DataTable<Appointment>
          data={rows}
          loading={loading}
          rowKey={(a) => a.id}
          pageSize={12}
          empty={{ title: 'No appointments for this filter' }}
          columns={[
            { key: 'time', header: 'Time', sortValue: (a) => a.time, render: (a) => <span className="num font-semibold">{formatTime(a.time)}</span> },
            {
              key: 'patient',
              header: 'Patient',
              sortValue: (a) => a.patient?.user?.name ?? '',
              render: (a) => (
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white">{a.patient?.user?.name}</p>
                  <p className="num text-xs text-slate-500">
                    {a.code}, {a.patient?.user?.phone}
                  </p>
                </div>
              ),
            },
            { key: 'doctor', header: 'Doctor', hideOnMobile: true, sortValue: (a) => a.doctor?.user?.name ?? '', render: (a) => a.doctor?.user?.name },
            { key: 'type', header: 'Type', hideOnMobile: true, render: (a) => (a.type === 'video' ? <Badge tone="brand"><Video className="h-3 w-3" /> Video</Badge> : 'Clinic') },
            { key: 'status', header: 'Status', render: (a) => <span className="inline-flex items-center gap-2"><AppointmentStatusBadge status={a.status} />{a.tokenNumber && a.status !== 'confirmed' ? <span className="num text-xs font-bold">#{a.tokenNumber}</span> : null}</span> },
            {
              key: 'actions',
              header: '',
              className: 'text-right',
              render: (a) =>
                a.status === 'confirmed' ? (
                  <div className="flex justify-end gap-1">
                    {a.date === todayStr() && a.type === 'in_person' && (
                      <Button size="sm" icon={<LogIn className="h-4 w-4" />} onClick={() => void checkIn(a)}>
                        Check in
                      </Button>
                    )}
                    <Button size="icon" variant="ghost" aria-label="Reschedule" title="Reschedule" onClick={() => setRescheduling(a)}>
                      <CalendarClock className="h-4 w-4" />
                    </Button>
                    <Button size="icon" variant="ghost" aria-label="Cancel" title="Cancel" className="text-pulse-600" onClick={() => setCancelling(a)}>
                      <XCircle className="h-4 w-4" />
                    </Button>
                  </div>
                ) : null,
            },
          ]}
        />
      </Card>
      {bookOpen && <BookForPatientModal open onClose={() => setBookOpen(false)} onBooked={() => void reload(true)} />}
      {cancelling && <CancelAppointmentModal appointment={cancelling} onClose={() => setCancelling(null)} onDone={() => { setCancelling(null); void reload(true) }} />}
      {rescheduling && <RescheduleModal appointment={rescheduling} onClose={() => setRescheduling(null)} onDone={() => { setRescheduling(null); void reload(true) }} />}
    </div>
  )
}
