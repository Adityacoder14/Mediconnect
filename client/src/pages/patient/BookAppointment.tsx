import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { format, parseISO } from 'date-fns'
import { ArrowLeft, Bot, Building2, CalendarCheck, CalendarPlus, CheckCircle2, Hospital, MessageSquareText, Sparkles, Video } from 'lucide-react'
import toast from 'react-hot-toast'
import { DepartmentIcon } from '@/components/shared/DepartmentIcon'
import { DoctorCard } from '@/components/shared/DoctorCard'
import { RatingStars } from '@/components/shared/RatingStars'
import { SlotPicker } from '@/components/shared/SlotPicker'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { Textarea } from '@/components/ui/Field'
import { Modal } from '@/components/ui/Modal'
import { PageHeader } from '@/components/ui/PageHeader'
import { SearchInput } from '@/components/ui/SearchInput'
import { PageLoader } from '@/components/ui/Spinner'
import { Stepper } from '@/components/ui/Stepper'
import { RISK_LEVEL } from '@/config/constants'
import { useApi } from '@/hooks/useApi'
import { useClinicSettings } from '@/hooks/useClinicSettings'
import { aiService } from '@/services/ai.service'
import { appointmentService } from '@/services/appointment.service'
import { departmentService, doctorService, type Review } from '@/services/people.service'
import type { Appointment, AppointmentType, Doctor } from '@/types'
import { cn } from '@/utils/cn'
import { getErrorMessage } from '@/utils/errors'
import { formatCurrency, formatDay, formatTime, timeAgo } from '@/utils/format'
import { downloadAppointmentIcs } from '@/utils/ics'

const STEPS = ['Department', 'Doctor', 'Date and time', 'Confirm']

function ReviewsModal({ doctor, onClose }: { doctor: Doctor; onClose: () => void }) {
  const { data, loading } = useApi<Review[]>(() => doctorService.reviews(doctor.id), [doctor.id])
  return (
    <Modal open onClose={onClose} title={`Reviews for ${doctor.user?.name}`} description={`${doctor.rating.toFixed(1)} average from ${doctor.ratingCount} patients`}>
      {loading ? (
        <PageLoader />
      ) : !data?.length ? (
        <p className="py-6 text-center text-sm text-slate-500">No reviews yet.</p>
      ) : (
        <ul className="space-y-3">
          {data.map((r, i) => (
            <li key={i} className="rounded-xl bg-paper p-3 dark:bg-night-900">
              <div className="flex items-center justify-between">
                <RatingStars value={r.stars} />
                <span className="text-xs text-slate-500">{timeAgo(r.createdAt)}</span>
              </div>
              {r.comment && <p className="mt-1.5 text-sm text-slate-700 dark:text-slate-200">{r.comment}</p>}
              <p className="mt-1 text-xs text-slate-500">{r.patientName}</p>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  )
}

export default function BookAppointment() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const settings = useClinicSettings()
  const checkId = params.get('check')

  const departments = useApi(() => departmentService.list(), [])
  const allDoctors = useApi(() => doctorService.list(), [])
  const checks = useApi(() => (checkId ? aiService.history() : Promise.resolve([])), [checkId])
  const aiCheck = checks.data?.find((c) => c.id === checkId)

  const [step, setStep] = useState(0)
  const [departmentId, setDepartmentId] = useState(params.get('department') ?? '')
  const [doctor, setDoctor] = useState<Doctor | null>(null)
  const [date, setDate] = useState(format(new Date(), 'yyyy-MM-dd'))
  const [time, setTime] = useState('')
  const [type, setType] = useState<AppointmentType>('in_person')
  const [reason, setReason] = useState(params.get('reason') ?? '')
  const [attachAi, setAttachAi] = useState(true)
  const [search, setSearch] = useState('')
  const [booking, setBooking] = useState(false)
  const [booked, setBooked] = useState<Appointment | null>(null)
  const [reviewsFor, setReviewsFor] = useState<Doctor | null>(null)

  // Coming from the symptom checker: jump straight to choosing a doctor
  useEffect(() => {
    if (params.get('department')) setStep(1)
  }, [params])

  const [prefilled, setPrefilled] = useState(false)
  useEffect(() => {
    if (aiCheck && !prefilled) {
      setPrefilled(true)
      setReason((r) => r || `AI symptom check suggests ${aiCheck.conditions[0]?.name ?? 'a check-up'} (${aiCheck.riskLevel} risk).`)
    }
  }, [aiCheck, prefilled])

  const doctors = useMemo(() => {
    let list = allDoctors.data ?? []
    if (search.trim()) {
      const s = search.toLowerCase()
      list = list.filter((d) => d.user?.name.toLowerCase().includes(s) || d.specialization.toLowerCase().includes(s))
    } else if (departmentId) {
      list = list.filter((d) => d.departmentId === departmentId)
    }
    return list
  }, [allDoctors.data, departmentId, search])

  const department = departments.data?.find((d) => d.id === departmentId)

  const confirm = async () => {
    if (!doctor) return
    setBooking(true)
    try {
      const appt = await appointmentService.book({
        doctorId: doctor.id,
        date,
        time,
        type,
        reason,
        aiAssessment:
          aiCheck && attachAi
            ? {
                checkId: aiCheck.id,
                topCondition: aiCheck.conditions[0]?.name ?? '',
                probability: aiCheck.conditions[0]?.probability ?? 0,
                riskLevel: aiCheck.riskLevel,
                symptoms: aiCheck.input.symptoms,
              }
            : undefined,
      })
      setBooked(appt)
      toast.success('Appointment booked')
    } catch (err) {
      toast.error(getErrorMessage(err))
      if (getErrorMessage(err).includes('taken')) setStep(2)
    } finally {
      setBooking(false)
    }
  }

  if (booked) {
    return (
      <div className="mx-auto max-w-xl">
        <Card className="p-8 text-center">
          <CheckCircle2 className="mx-auto h-16 w-16 text-emerald-500" />
          <h1 className="mt-4 text-2xl font-bold text-slate-900 dark:text-white">Appointment confirmed</h1>
          <p className="mt-2 text-slate-600 dark:text-slate-300">
            {booked.doctor?.user?.name}, {formatDay(booked.date)} at {formatTime(booked.time)}
          </p>
          <p className="num mt-1 text-sm text-slate-500">Booking ID {booked.code}</p>
          <div className="mt-5 rounded-xl bg-paper p-4 text-left text-sm text-slate-600 dark:bg-night-900 dark:text-slate-300">
            {booked.type === 'video' ? (
              <p>
                This is a video consultation. On the day, open <strong>My appointments</strong> and press <strong>Join video call</strong> a few minutes before your time.
              </p>
            ) : (
              <p>
                Please arrive 10 minutes early and check in at reception. Your token number will appear on your phone. Room {booked.doctor?.room}.
              </p>
            )}
          </div>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Button variant="outline" icon={<CalendarPlus className="h-4 w-4" />} onClick={() => downloadAppointmentIcs(booked, settings.clinicName, settings.address)}>
              Add to calendar
            </Button>
            <Button onClick={() => navigate('/patient/appointments')}>View my appointments</Button>
          </div>
        </Card>
      </div>
    )
  }

  return (
    <div>
      <PageHeader title="Book an appointment" description="Choose a department, a doctor and a free time. Video consultations are available with many doctors." />
      <Card className="mb-6 p-4">
        <Stepper steps={STEPS} current={step} />
      </Card>

      {aiCheck && (
        <div className="mb-6 flex flex-wrap items-center gap-3 rounded-2xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm dark:border-brand-500/30 dark:bg-brand-500/10">
          <Bot className="h-5 w-5 text-brand-700 dark:text-brand-300" />
          <span className="flex-1 text-slate-700 dark:text-slate-200">
            From your symptom check: <strong>{aiCheck.conditions[0]?.name}</strong> ({aiCheck.conditions[0]?.probability}%), {RISK_LEVEL[aiCheck.riskLevel].label.toLowerCase()}. Suggested: {aiCheck.recommendedSpecialist}.
          </span>
        </div>
      )}

      {step === 0 && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center gap-3">
            <SearchInput value={search} onChange={(v) => { setSearch(v); if (v) setStep(1) }} placeholder="Search a doctor by name or speciality" className="w-full max-w-md" />
            <Link to="/patient/symptom-checker" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 hover:underline dark:text-brand-300">
              <Sparkles className="h-4 w-4" /> Not sure whom to see? Check your symptoms
            </Link>
          </div>
          {departments.loading ? (
            <PageLoader />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {departments.data
                ?.filter((d) => d.isActive)
                .map((d) => {
                  const count = allDoctors.data?.filter((doc) => doc.departmentId === d.id).length ?? 0
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => {
                        setDepartmentId(d.id)
                        setDoctor(null)
                        setStep(1)
                      }}
                      className={cn('flex items-start gap-3 rounded-2xl border bg-white p-4 text-left transition-colors hover:border-brand-400 dark:bg-night-800', departmentId === d.id ? 'border-brand-600' : 'border-line dark:border-night-600')}
                    >
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
                        <DepartmentIcon name={d.icon} />
                      </span>
                      <span>
                        <span className="block font-semibold text-slate-900 dark:text-white">{d.name}</span>
                        <span className="mt-0.5 block text-xs text-slate-500">{d.description}</span>
                        <span className="mt-1.5 block text-xs font-medium text-brand-700 dark:text-brand-300">
                          {count} doctor{count === 1 ? '' : 's'}
                        </span>
                      </span>
                    </button>
                  )
                })}
            </div>
          )}
        </div>
      )}

      {step === 1 && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="ghost" size="sm" icon={<ArrowLeft className="h-4 w-4" />} onClick={() => { setSearch(''); setStep(0) }}>
              Departments
            </Button>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {search ? `Results for "${search}"` : department ? `${department.name}: choose a doctor` : 'All doctors'}
            </p>
          </div>
          {doctors.length === 0 ? (
            <Card>
              <EmptyState title="No doctors found" description="Try another department or search term." />
            </Card>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {doctors.map((d) => (
                <div key={d.id}>
                  <DoctorCard
                    doctor={d}
                    selected={doctor?.id === d.id}
                    onSelect={() => {
                      setDoctor(d)
                      setTime('')
                      if (!d.videoConsult) setType('in_person')
                      setStep(2)
                    }}
                  />
                  <div className="mt-1.5 flex gap-4 px-1 text-xs">
                    {d.ratingCount > 0 && (
                      <button type="button" onClick={() => setReviewsFor(d)} className="inline-flex items-center gap-1 font-semibold text-brand-700 hover:underline dark:text-brand-300">
                        <MessageSquareText className="h-3.5 w-3.5" /> Read {d.ratingCount} reviews
                      </button>
                    )}
                    {d.bio && <span className="line-clamp-1 text-slate-500">{d.bio}</span>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {step === 2 && doctor && (
        <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
          <Card className="p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <Button variant="ghost" size="sm" icon={<ArrowLeft className="h-4 w-4" />} onClick={() => setStep(1)}>
                Change doctor
              </Button>
              {doctor.videoConsult && (
                <div className="inline-flex rounded-xl bg-paper p-1 dark:bg-night-900" role="radiogroup" aria-label="Consultation type">
                  {(['in_person', 'video'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      role="radio"
                      aria-checked={type === t}
                      onClick={() => setType(t)}
                      className={cn('inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium', type === t ? 'bg-white text-slate-900 shadow-sm dark:bg-night-700 dark:text-white' : 'text-slate-500')}
                    >
                      {t === 'video' ? <Video className="h-4 w-4" /> : <Hospital className="h-4 w-4" />}
                      {t === 'video' ? 'Video' : 'At clinic'}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <SlotPicker doctorId={doctor.id} date={date} time={time} onChange={(d, t) => { setDate(d); setTime(t) }} />
          </Card>
          <Card className="h-fit p-5">
            <p className="text-xs text-slate-500">Your selection</p>
            <p className="mt-1 font-semibold text-slate-900 dark:text-white">{doctor.user?.name}</p>
            <p className="text-sm text-slate-500">{doctor.specialization}</p>
            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-500">Date</dt>
                <dd className="font-medium">{formatDay(date)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Time</dt>
                <dd className="font-medium">{time ? formatTime(time) : 'Choose a slot'}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Type</dt>
                <dd className="font-medium">{type === 'video' ? 'Video consultation' : `At clinic, room ${doctor.room}`}</dd>
              </div>
              <div className="flex justify-between border-t border-line pt-2 dark:border-night-600">
                <dt className="text-slate-500">Fee</dt>
                <dd className="num font-bold">{formatCurrency(doctor.fee)}</dd>
              </div>
            </dl>
            <Button className="mt-5 w-full" disabled={!time} onClick={() => setStep(3)}>
              Continue
            </Button>
          </Card>
        </div>
      )}

      {step === 3 && doctor && (
        <Card className="mx-auto max-w-2xl p-6">
          <Button variant="ghost" size="sm" icon={<ArrowLeft className="h-4 w-4" />} onClick={() => setStep(2)}>
            Change time
          </Button>
          <h2 className="mt-4 text-lg font-semibold text-slate-900 dark:text-white">Confirm your appointment</h2>
          <dl className="mt-4 grid gap-4 rounded-xl bg-paper p-4 text-sm sm:grid-cols-2 dark:bg-night-900">
            <div>
              <dt className="text-xs text-slate-500">Doctor</dt>
              <dd className="font-semibold">{doctor.user?.name}</dd>
              <dd className="text-xs text-slate-500">{doctor.specialization}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">When</dt>
              <dd className="font-semibold">
                {formatDay(date)}, {formatTime(time)}
              </dd>
              <dd className="text-xs text-slate-500">{format(parseISO(date), 'EEEE, d MMMM yyyy')}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Where</dt>
              <dd className="flex items-center gap-1.5 font-semibold">
                {type === 'video' ? <Video className="h-4 w-4" /> : <Building2 className="h-4 w-4" />}
                {type === 'video' ? 'Video consultation (link on your appointments page)' : `${settings.clinicName}, room ${doctor.room}`}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Consultation fee</dt>
              <dd className="num font-semibold">{formatCurrency(doctor.fee)}, pay at the clinic or online</dd>
            </div>
          </dl>
          <Textarea className="mt-1" wrapperClassName="mt-5" label="Reason for visit" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Briefly describe your problem, e.g. fever for 3 days" />
          {aiCheck && (
            <label className="mt-4 flex items-start gap-2 text-sm text-slate-600 dark:text-slate-300">
              <input type="checkbox" checked={attachAi} onChange={(e) => setAttachAi(e.target.checked)} className="mt-0.5 h-4 w-4 accent-brand-700" />
              <span>
                Share my AI symptom check with the doctor <Badge tone="brand">{aiCheck.conditions[0]?.name}</Badge>
              </span>
            </label>
          )}
          <div className="mt-6 flex justify-end">
            <Button size="lg" icon={<CalendarCheck className="h-5 w-5" />} loading={booking} onClick={confirm}>
              Confirm booking
            </Button>
          </div>
        </Card>
      )}

      {reviewsFor && <ReviewsModal doctor={reviewsFor} onClose={() => setReviewsFor(null)} />}
    </div>
  )
}
