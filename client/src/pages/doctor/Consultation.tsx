import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { addDays, format } from 'date-fns'
import { ArrowLeft, Bot, CheckCircle2, ClipboardCopy, Download, FlaskConical, Play, Video } from 'lucide-react'
import toast from 'react-hot-toast'
import { MedicineEditor, emptyMedicine } from '@/components/shared/MedicineEditor'
import { PatientSummary } from '@/components/shared/PatientSummary'
import { VitalsForm, vitalsDraftToNumbers, type VitalsDraft } from '@/components/shared/VitalsForm'
import { AppointmentStatusBadge, Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { Input, Textarea } from '@/components/ui/Field'
import { ErrorState } from '@/components/ui/EmptyState'
import { Modal } from '@/components/ui/Modal'
import { PageHeader } from '@/components/ui/PageHeader'
import { PageLoader } from '@/components/ui/Spinner'
import { TagInput } from '@/components/ui/TagInput'
import { RISK_LEVEL } from '@/config/constants'
import { useApi } from '@/hooks/useApi'
import { useClinicSettings } from '@/hooks/useClinicSettings'
import { appointmentService, type CompleteVisitResult } from '@/services/appointment.service'
import { labService } from '@/services/lab.service'
import { patientService } from '@/services/people.service'
import type { Medicine } from '@/types'
import { cn } from '@/utils/cn'
import { getErrorMessage } from '@/utils/errors'
import { formatCurrency, formatDate, formatTime, todayStr } from '@/utils/format'
import { downloadPrescriptionPdf } from '@/utils/pdf'

const COMMON_DIAGNOSES = [
  'Acute viral fever', 'Upper respiratory tract infection', 'Acute gastroenteritis', 'Essential hypertension', 'Type 2 diabetes mellitus',
  'Acute pharyngitis', 'Migraine', 'Gastro-oesophageal reflux disease', 'Urinary tract infection', 'Vitamin D deficiency',
  'Iron deficiency anaemia', 'Allergic rhinitis', 'Bronchial asthma', 'Lumbar strain', 'Dengue fever', 'Typhoid fever',
]

/** The doctor's workspace for one visit: history on the left, notes + prescription + tests on the right */
export default function Consultation() {
  const { appointmentId = '' } = useParams()
  const navigate = useNavigate()
  const settings = useClinicSettings()
  const appt = useApi(() => appointmentService.get(appointmentId), [appointmentId])
  const record = useApi(() => (appt.data ? patientService.record(appt.data.patientId) : Promise.resolve(null)), [appt.data?.patientId])
  const tests = useApi(() => labService.tests(), [])

  const [vitals, setVitals] = useState<VitalsDraft>({})
  const [complaint, setComplaint] = useState('')
  const [symptoms, setSymptoms] = useState<string[]>([])
  const [diagnosis, setDiagnosis] = useState('')
  const [notes, setNotes] = useState('')
  const [medicines, setMedicines] = useState<Medicine[]>([emptyMedicine()])
  const [advice, setAdvice] = useState('')
  const [followUp, setFollowUp] = useState('')
  const [labIds, setLabIds] = useState<string[]>([])
  const [labPriority, setLabPriority] = useState<'routine' | 'urgent'>('routine')
  const [labSearch, setLabSearch] = useState('')
  const [saving, setSaving] = useState(false)
  const [starting, setStarting] = useState(false)
  const [done, setDone] = useState<CompleteVisitResult | null>(null)

  useEffect(() => {
    if (appt.data) {
      setComplaint(appt.data.reason)
      if (appt.data.aiAssessment) setSymptoms(appt.data.aiAssessment.symptoms.map((s) => s.replace(/_/g, ' ')))
    }
  }, [appt.data])

  const lastRx = record.data?.prescriptions[0]
  const filteredTests = useMemo(() => {
    const s = labSearch.toLowerCase()
    return (tests.data ?? []).filter((t) => t.isActive && (!s || t.name.toLowerCase().includes(s) || t.code.toLowerCase().includes(s)))
  }, [tests.data, labSearch])

  if (appt.loading && !appt.data) return <PageLoader label="Opening consultation" />
  if (appt.error || !appt.data) return <ErrorState message={appt.error ?? 'Appointment not found.'} onRetry={() => void appt.reload()} />
  const a = appt.data
  const patient = record.data?.patient ?? a.patient
  const editable = ['checked_in', 'in_consultation', 'confirmed'].includes(a.status)
  const labTotal = (tests.data ?? []).filter((t) => labIds.includes(t.id)).reduce((s, t) => s + t.price, 0)

  const start = async () => {
    setStarting(true)
    try {
      await appointmentService.setStatus(a.id, 'in_consultation')
      await appt.reload(true)
      if (a.type === 'video' && a.meetingLink) window.open(a.meetingLink, '_blank', 'noopener')
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setStarting(false)
    }
  }

  const complete = async () => {
    if (!diagnosis.trim()) {
      toast.error('Enter a diagnosis before completing the visit.')
      document.getElementById('diagnosis')?.focus()
      return
    }
    setSaving(true)
    try {
      const result = await appointmentService.complete(a.id, {
        vitals: vitalsDraftToNumbers(vitals),
        chiefComplaint: complaint,
        symptoms,
        diagnosis,
        notes,
        medicines: medicines.filter((m) => m.name.trim()),
        advice,
        followUpDate: followUp || undefined,
        labTestIds: labIds,
        labPriority,
      })
      setDone(result)
      toast.success('Consultation completed')
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div>
      <PageHeader
        title={`Consultation: ${a.patient?.user?.name ?? ''}`}
        description={
          <span className="inline-flex flex-wrap items-center gap-2">
            {a.code}, {formatDate(a.date)} at {formatTime(a.time)}
            {a.tokenNumber ? `, token ${a.tokenNumber}` : ''} <AppointmentStatusBadge status={a.status} />
          </span>
        }
        actions={
          <>
            <Link to="/doctor">
              <Button variant="ghost" icon={<ArrowLeft className="h-4 w-4" />}>
                Queue
              </Button>
            </Link>
            {a.type === 'video' && a.meetingLink && (
              <a href={a.meetingLink} target="_blank" rel="noreferrer">
                <Button variant="outline" icon={<Video className="h-4 w-4" />}>
                  Open video call
                </Button>
              </a>
            )}
            {(a.status === 'checked_in' || (a.status === 'confirmed' && a.type === 'video')) && (
              <Button icon={<Play className="h-4 w-4" />} onClick={start} loading={starting}>
                Start consultation
              </Button>
            )}
          </>
        }
      />

      {!editable && (
        <div className="mb-6 rounded-xl bg-paper px-4 py-3 text-sm text-slate-600 dark:bg-night-800 dark:text-slate-300">
          This appointment is {a.status.replace('_', ' ')}. Open the patient's record to see the visit notes.{' '}
          <Link to={`/doctor/patients/${a.patientId}`} className="font-semibold text-brand-700 hover:underline dark:text-brand-300">
            Open record
          </Link>
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[340px_1fr]">
        {/* Left: patient context */}
        <div className="space-y-6 xl:sticky xl:top-20 xl:h-fit">
          <Card className="p-5">{patient ? <PatientSummary patient={patient} latestVitals={record.data?.vitals[0]} /> : <PageLoader />}</Card>
          {a.aiAssessment && (
            <Card className="border-brand-200 p-5 dark:border-brand-500/30">
              <p className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                <Bot className="h-4 w-4 text-brand-600" /> AI pre-assessment from the patient
              </p>
              <p className="mt-2 text-sm">
                Most likely <strong>{a.aiAssessment.topCondition}</strong> ({a.aiAssessment.probability}%)
              </p>
              <Badge tone={RISK_LEVEL[a.aiAssessment.riskLevel].tone} className="mt-2">
                {RISK_LEVEL[a.aiAssessment.riskLevel].label}
              </Badge>
              <p className="mt-2 text-xs text-slate-500">Symptoms: {a.aiAssessment.symptoms.join(', ').replace(/_/g, ' ')}</p>
              <p className="mt-2 text-xs text-slate-500">A suggestion only. Your clinical judgement decides the diagnosis.</p>
            </Card>
          )}
          <Card>
            <CardHeader title="Previous visits" action={<Link to={`/doctor/patients/${a.patientId}`} className="text-xs font-semibold text-brand-700 hover:underline dark:text-brand-300">Full record</Link>} />
            <ul className="divide-y divide-line text-sm dark:divide-night-700">
              {(record.data?.consultations ?? []).slice(0, 4).map((c) => (
                <li key={c.id} className="px-5 py-3">
                  <p className="font-medium text-slate-900 dark:text-white">{c.diagnosis}</p>
                  <p className="text-xs text-slate-500">
                    {formatDate(c.date)}, {c.doctor?.user?.name}
                  </p>
                </li>
              ))}
              {record.data && record.data.consultations.length === 0 && <li className="px-5 py-4 text-slate-500">First visit</li>}
            </ul>
          </Card>
          {record.data && record.data.labOrders.some((o) => o.status === 'completed') && (
            <Card>
              <CardHeader title="Recent lab results" />
              <ul className="divide-y divide-line text-sm dark:divide-night-700">
                {record.data.labOrders
                  .filter((o) => o.status === 'completed')
                  .slice(0, 3)
                  .map((o) => {
                    const flagged = o.results?.filter((r) => r.flag !== 'normal') ?? []
                    return (
                      <li key={o.id} className="px-5 py-3">
                        <p className="font-medium text-slate-900 dark:text-white">{o.test?.name}</p>
                        <p className="text-xs text-slate-500">{formatDate(o.completedAt)}</p>
                        {flagged.map((r) => (
                          <p key={r.parameter} className="num text-xs font-semibold text-pulse-600">
                            {r.parameter}: {r.value} {r.unit} ({r.flag})
                          </p>
                        ))}
                      </li>
                    )
                  })}
              </ul>
            </Card>
          )}
        </div>

        {/* Right: the visit */}
        <fieldset disabled={!editable || saving} className="min-w-0 space-y-6">
          <Card>
            <CardHeader title="Vitals" description="Leave blank what you did not measure" />
            <div className="p-5">
              <VitalsForm value={vitals} onChange={setVitals} />
            </div>
          </Card>

          <Card>
            <CardHeader title="Clinical notes" />
            <div className="space-y-4 p-5">
              <Input label="Chief complaint" value={complaint} onChange={(e) => setComplaint(e.target.value)} />
              <TagInput label="Symptoms" value={symptoms} onChange={setSymptoms} placeholder="e.g. fever, headache" />
              <div>
                <Input id="diagnosis" label="Diagnosis" required list="diagnosis-options" value={diagnosis} onChange={(e) => setDiagnosis(e.target.value)} placeholder="e.g. Acute viral fever" />
                <datalist id="diagnosis-options">
                  {COMMON_DIAGNOSES.map((d) => (
                    <option key={d} value={d} />
                  ))}
                </datalist>
              </div>
              <Textarea label="Examination notes" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Findings on examination" />
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Prescription"
              action={
                lastRx && (
                  <Button size="sm" variant="ghost" icon={<ClipboardCopy className="h-4 w-4" />} onClick={() => setMedicines(lastRx.medicines.map((m) => ({ ...m })))}>
                    Repeat last ({lastRx.code})
                  </Button>
                )
              }
            />
            <div className="p-5">
              <MedicineEditor value={medicines} onChange={setMedicines} allergies={patient?.allergies} />
            </div>
          </Card>

          <Card>
            <CardHeader title="Lab tests" icon={<FlaskConical className="h-5 w-5" />} description={labIds.length ? `${labIds.length} selected, ${formatCurrency(labTotal)}` : 'Optional'} />
            <div className="space-y-3 p-5">
              <div className="flex flex-wrap items-center gap-3">
                <input className="field max-w-xs py-2" placeholder="Search tests" value={labSearch} onChange={(e) => setLabSearch(e.target.value)} aria-label="Search tests" />
                <div className="inline-flex rounded-xl bg-paper p-1 dark:bg-night-900" role="radiogroup" aria-label="Priority">
                  {(['routine', 'urgent'] as const).map((p) => (
                    <button key={p} type="button" role="radio" aria-checked={labPriority === p} onClick={() => setLabPriority(p)} className={cn('rounded-lg px-3 py-1 text-sm font-medium capitalize', labPriority === p ? (p === 'urgent' ? 'bg-pulse-600 text-white' : 'bg-white shadow-sm dark:bg-night-700') : 'text-slate-500')}>
                      {p}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid max-h-64 gap-2 overflow-y-auto sm:grid-cols-2">
                {filteredTests.map((t) => {
                  const on = labIds.includes(t.id)
                  return (
                    <label key={t.id} className={cn('flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 text-sm', on ? 'border-brand-500 bg-brand-50 dark:bg-brand-500/10' : 'border-line dark:border-night-600')}>
                      <input type="checkbox" checked={on} onChange={() => setLabIds((ids) => (on ? ids.filter((x) => x !== t.id) : [...ids, t.id]))} className="h-4 w-4 accent-brand-700" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium text-slate-900 dark:text-white">{t.name}</span>
                        <span className="text-xs text-slate-500">{t.code}</span>
                      </span>
                      <span className="num text-xs text-slate-500">{formatCurrency(t.price)}</span>
                    </label>
                  )
                })}
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader title="Advice and follow-up" />
            <div className="grid gap-4 p-5 md:grid-cols-[1fr_240px]">
              <Textarea label="Advice for the patient" rows={3} value={advice} onChange={(e) => setAdvice(e.target.value)} placeholder="Diet, rest, warning signs to watch for" />
              <div>
                <Input label="Follow-up date" type="date" min={todayStr()} value={followUp} onChange={(e) => setFollowUp(e.target.value)} />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {[
                    ['1 week', 7],
                    ['2 weeks', 14],
                    ['1 month', 30],
                  ].map(([label, days]) => (
                    <button key={label} type="button" onClick={() => setFollowUp(format(addDays(new Date(), Number(days)), 'yyyy-MM-dd'))} className="rounded-lg bg-slate-100 px-2 py-1 text-xs font-medium hover:bg-slate-200 dark:bg-night-700 dark:hover:bg-night-600">
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </Card>

          {editable && (
            <div className="sticky bottom-4 z-10 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-white/95 p-4 shadow-lg backdrop-blur dark:border-night-600 dark:bg-night-800/95">
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Completing creates the prescription, sends {labIds.length ? `${labIds.length} lab order(s)` : 'no lab orders'} and a bill of{' '}
                <strong className="num">{formatCurrency((a.doctor?.fee ?? 0) + labTotal)}</strong>.
              </p>
              <Button size="lg" icon={<CheckCircle2 className="h-5 w-5" />} loading={saving} onClick={complete}>
                Complete consultation
              </Button>
            </div>
          )}
        </fieldset>
      </div>

      {done && (
        <Modal
          open
          onClose={() => navigate('/doctor')}
          title="Consultation completed"
          description={`${a.patient?.user?.name} has been notified.`}
          footer={
            <>
              {done.prescription && (
                <Button variant="outline" icon={<Download className="h-4 w-4" />} onClick={() => void downloadPrescriptionPdf(done.prescription!, settings)}>
                  Prescription PDF
                </Button>
              )}
              <Button onClick={() => navigate('/doctor')}>Back to queue</Button>
            </>
          }
        >
          <ul className="space-y-2 text-sm">
            {done.prescription && (
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" /> Prescription {done.prescription.code} with {done.prescription.medicines.length} medicine(s)
              </li>
            )}
            {done.labOrders.length > 0 && (
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" /> {done.labOrders.length} lab test(s) sent to the lab
              </li>
            )}
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-500" /> Bill {done.invoice.code} for {formatCurrency(done.invoice.total)} sent to reception
            </li>
          </ul>
        </Modal>
      )}
    </div>
  )
}
