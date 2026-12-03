import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { format, parseISO } from 'date-fns'
import { Bot, CalendarClock, CalendarPlus, CalendarX2, FileText, Star, Video } from 'lucide-react'
import { CancelAppointmentModal, RateVisitModal, RescheduleModal } from '@/components/shared/AppointmentModals'
import { PrescriptionModal } from '@/components/shared/PrescriptionModal'
import { RatingStars } from '@/components/shared/RatingStars'
import { Avatar } from '@/components/ui/Avatar'
import { AppointmentStatusBadge, Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState, ErrorState } from '@/components/ui/EmptyState'
import { PageHeader } from '@/components/ui/PageHeader'
import { PageLoader } from '@/components/ui/Spinner'
import { Tabs } from '@/components/ui/Tabs'
import { useApi } from '@/hooks/useApi'
import { useClinicSettings } from '@/hooks/useClinicSettings'
import { useRealtime } from '@/hooks/useRealtime'
import { appointmentService } from '@/services/appointment.service'
import { prescriptionService } from '@/services/clinical.service'
import type { Appointment, Prescription } from '@/types'
import { getErrorMessage } from '@/utils/errors'
import { formatDay, formatTime, todayStr } from '@/utils/format'
import { downloadAppointmentIcs } from '@/utils/ics'
import toast from 'react-hot-toast'

export default function MyAppointments() {
  const settings = useClinicSettings()
  const { data, loading, error, reload, setData } = useApi(() => appointmentService.list(), [])
  const [tab, setTab] = useState('upcoming')
  const [cancelling, setCancelling] = useState<Appointment | null>(null)
  const [rescheduling, setRescheduling] = useState<Appointment | null>(null)
  const [rating, setRating] = useState<Appointment | null>(null)
  const [rx, setRx] = useState<Prescription | null>(null)

  useRealtime(['appointments:changed', 'queue:updated'], () => void reload(true))

  const replace = (a: Appointment) => setData((list) => list?.map((x) => (x.id === a.id ? a : x)) ?? null)

  const groups = useMemo(() => {
    const list = data ?? []
    const today = todayStr()
    const upcoming = list.filter((a) => ['confirmed', 'checked_in', 'in_consultation'].includes(a.status) && a.date >= today).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
    const past = list.filter((a) => a.status === 'completed' || a.status === 'no_show' || (a.status === 'confirmed' && a.date < today))
    const cancelled = list.filter((a) => a.status === 'cancelled')
    return { upcoming, past, cancelled }
  }, [data])

  const shown = tab === 'upcoming' ? groups.upcoming : tab === 'past' ? groups.past : groups.cancelled

  const openPrescription = async (id: string) => {
    try {
      setRx(await prescriptionService.get(id))
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  return (
    <div>
      <PageHeader
        title="My appointments"
        description="Join video calls, reschedule or cancel upcoming visits, and rate past ones."
        actions={
          <Link to="/patient/book">
            <Button icon={<CalendarPlus className="h-4 w-4" />}>Book appointment</Button>
          </Link>
        }
      />
      <Tabs
        className="mb-4"
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'upcoming', label: 'Upcoming', count: groups.upcoming.length },
          { id: 'past', label: 'Past', count: groups.past.length },
          { id: 'cancelled', label: 'Cancelled', count: groups.cancelled.length },
        ]}
      />
      {error && <ErrorState message={error} onRetry={() => void reload()} />}
      {loading && !data ? (
        <PageLoader />
      ) : shown.length === 0 ? (
        <Card>
          <EmptyState
            icon={<CalendarX2 className="h-6 w-6" />}
            title={tab === 'upcoming' ? 'No upcoming appointments' : tab === 'past' ? 'No past visits yet' : 'No cancelled appointments'}
            action={tab === 'upcoming' && <Link to="/patient/book"><Button size="sm">Book an appointment</Button></Link>}
          />
        </Card>
      ) : (
        <div className="space-y-3">
          {shown.map((a) => {
            const isToday = a.date === todayStr()
            return (
              <Card key={a.id} className="p-4 sm:p-5">
                <div className="flex flex-wrap items-start gap-4">
                  <div className="w-16 shrink-0 rounded-xl bg-paper py-2 text-center dark:bg-night-900">
                    <p className="text-[11px] font-medium text-slate-500">{format(parseISO(a.date), 'MMM')}</p>
                    <p className="num text-2xl font-bold text-slate-900 dark:text-white">{format(parseISO(a.date), 'd')}</p>
                    <p className="text-[11px] text-slate-500">{format(parseISO(a.date), 'EEE')}</p>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Avatar name={a.doctor?.user?.name ?? ''} size="xs" />
                      <p className="font-semibold text-slate-900 dark:text-white">{a.doctor?.user?.name}</p>
                      <AppointmentStatusBadge status={a.status} />
                      {a.type === 'video' && (
                        <Badge tone="brand">
                          <Video className="h-3 w-3" /> Video
                        </Badge>
                      )}
                    </div>
                    <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                      {a.doctor?.specialization}, {formatDay(a.date)} at {formatTime(a.time)}
                      {a.type === 'in_person' && `, room ${a.doctor?.room}`}
                    </p>
                    <p className="mt-1 text-sm text-slate-500">
                      {a.code}: {a.reason}
                    </p>
                    {a.aiAssessment && (
                      <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs text-brand-700 dark:text-brand-300">
                        <Bot className="h-3.5 w-3.5" /> AI pre-assessment shared: {a.aiAssessment.topCondition}
                      </p>
                    )}
                    {a.status === 'checked_in' && a.tokenNumber && (
                      <p className="mt-2 inline-flex items-center gap-2 rounded-xl bg-violet-50 px-3 py-1.5 text-sm font-semibold text-violet-800 dark:bg-violet-500/15 dark:text-violet-200">
                        Your token: <span className="num text-lg">{a.tokenNumber}</span>
                      </p>
                    )}
                    {a.status === 'in_consultation' && (
                      <p className="mt-2 text-sm font-semibold text-amber-700 dark:text-amber-300">The doctor is ready for you now.</p>
                    )}
                    {a.status === 'cancelled' && a.cancelReason && <p className="mt-1 text-xs text-slate-500">Reason: {a.cancelReason}</p>}
                    {a.rating && (
                      <div className="mt-2 flex items-center gap-2 text-xs text-slate-500">
                        <RatingStars value={a.rating.stars} /> {a.rating.comment}
                      </div>
                    )}
                  </div>
                  <div className="flex w-full flex-wrap gap-2 sm:w-auto sm:flex-col sm:items-end">
                    {a.type === 'video' && a.meetingLink && ['confirmed', 'checked_in', 'in_consultation'].includes(a.status) && (
                      <a href={a.meetingLink} target="_blank" rel="noreferrer" aria-disabled={!isToday} onClick={(e) => !isToday && e.preventDefault()}>
                        <Button size="sm" icon={<Video className="h-4 w-4" />} disabled={!isToday} title={isToday ? 'Opens a secure Jitsi video room' : 'Available on the day of the appointment'}>
                          Join video call
                        </Button>
                      </a>
                    )}
                    {a.status === 'confirmed' && (
                      <>
                        <Button size="sm" variant="outline" icon={<CalendarClock className="h-4 w-4" />} onClick={() => setRescheduling(a)}>
                          Reschedule
                        </Button>
                        <Button size="sm" variant="ghost" className="text-pulse-600" onClick={() => setCancelling(a)}>
                          Cancel
                        </Button>
                        <Button size="sm" variant="ghost" icon={<CalendarPlus className="h-4 w-4" />} onClick={() => downloadAppointmentIcs(a, settings.clinicName, settings.address)}>
                          Add to calendar
                        </Button>
                      </>
                    )}
                    {a.status === 'completed' && a.prescriptionId && (
                      <Button size="sm" variant="outline" icon={<FileText className="h-4 w-4" />} onClick={() => void openPrescription(a.prescriptionId!)}>
                        Prescription
                      </Button>
                    )}
                    {a.status === 'completed' && !a.rating && (
                      <Button size="sm" variant="secondary" icon={<Star className="h-4 w-4" />} onClick={() => setRating(a)}>
                        Rate visit
                      </Button>
                    )}
                  </div>
                </div>
              </Card>
            )
          })}
        </div>
      )}

      {cancelling && <CancelAppointmentModal appointment={cancelling} onClose={() => setCancelling(null)} onDone={(a) => { replace(a); setCancelling(null) }} />}
      {rescheduling && <RescheduleModal appointment={rescheduling} onClose={() => setRescheduling(null)} onDone={(a) => { replace(a); setRescheduling(null) }} />}
      {rating && <RateVisitModal appointment={rating} onClose={() => setRating(null)} onDone={(a) => { replace(a); setRating(null) }} />}
      <PrescriptionModal prescription={rx} onClose={() => setRx(null)} />
    </div>
  )
}
