import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertOctagon, ArrowLeft, Bot, CalendarPlus, ChevronDown, History, Phone, RotateCcw, Search, Sparkles, X } from 'lucide-react'
import toast from 'react-hot-toast'
import { extractSymptoms } from '@/ai/symptomEngine'
import { SYMPTOM_BY_ID, SYMPTOM_CATEGORIES, SYMPTOMS } from '@/ai/symptomData'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { Input, Select, Textarea } from '@/components/ui/Field'
import { PageHeader } from '@/components/ui/PageHeader'
import { ProgressBar } from '@/components/ui/ProgressBar'
import { Stepper } from '@/components/ui/Stepper'
import { RISK_LEVEL } from '@/config/constants'
import { useAuth } from '@/context/AuthContext'
import { useApi } from '@/hooks/useApi'
import { useDebounce } from '@/hooks/useDebounce'
import { aiService } from '@/services/ai.service'
import type { Gender, SymptomCheckResult, Severity } from '@/types'
import { cn } from '@/utils/cn'
import { getErrorMessage } from '@/utils/errors'
import { ageFromDob, timeAgo } from '@/utils/format'
import { env } from '@/config/env'

const STEPS = ['About you', 'Symptoms', 'Details', 'Result']

const DURATIONS = [
  { label: 'Today', days: 1 },
  { label: '2 to 3 days', days: 3 },
  { label: 'About a week', days: 7 },
  { label: '2 weeks', days: 14 },
  { label: 'A month or more', days: 30 },
]

const SEVERITIES: { id: Severity; label: string; hint: string }[] = [
  { id: 'mild', label: 'Mild', hint: 'Noticeable, but I can do my daily work' },
  { id: 'moderate', label: 'Moderate', hint: 'It is hard to work or sleep properly' },
  { id: 'severe', label: 'Severe', hint: 'I can barely function or it is getting worse fast' },
]

function RiskMeter({ score, level }: { score: number; level: SymptomCheckResult['riskLevel'] }) {
  const info = RISK_LEVEL[level]
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <p className={cn('text-2xl font-bold', level === 'low' ? 'text-emerald-700 dark:text-emerald-300' : level === 'moderate' ? 'text-amber-700 dark:text-amber-300' : 'text-pulse-600 dark:text-pulse-300')}>{info.label}</p>
        <p className="num text-sm text-slate-500">Risk score {score}/100</p>
      </div>
      <div className="relative mt-3 h-3 rounded-full bg-gradient-to-r from-emerald-400 via-amber-400 to-pulse-500" aria-hidden>
        <span className="absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-white bg-slate-900 shadow dark:border-night-800 dark:bg-white" style={{ left: `${Math.max(3, Math.min(97, score))}%` }} />
      </div>
      <div className="mt-1.5 flex justify-between text-[11px] text-slate-500">
        <span>Low</span>
        <span>Moderate</span>
        <span>High</span>
        <span>Emergency</span>
      </div>
      <p className="mt-3 text-sm text-slate-700 dark:text-slate-200">{info.description}</p>
    </div>
  )
}

export default function SymptomChecker() {
  const { patient } = useAuth()
  const navigate = useNavigate()
  const history = useApi(() => aiService.history(), [])

  const [step, setStep] = useState(0)
  const [age, setAge] = useState(String(ageFromDob(patient?.dob) ?? ''))
  const [gender, setGender] = useState<Gender>(patient?.gender ?? 'other')
  const [selected, setSelected] = useState<string[]>([])
  const [text, setText] = useState('')
  const [category, setCategory] = useState(SYMPTOM_CATEGORIES[0])
  const [search, setSearch] = useState('')
  const [durationDays, setDurationDays] = useState(3)
  const [severity, setSeverity] = useState<Severity>('moderate')
  const [result, setResult] = useState<SymptomCheckResult | null>(null)
  const [busy, setBusy] = useState(false)
  const [openCondition, setOpenCondition] = useState<string | null>(null)

  const [excluded, setExcluded] = useState<string[]>([])
  const debouncedText = useDebounce(text, 300)
  const detected = useMemo(() => (debouncedText.trim() ? extractSymptoms(debouncedText) : []), [debouncedText])
  // symptoms picked from the list + symptoms understood from the text (minus any the user switched off)
  const allSymptoms = [...new Set([...selected, ...detected.filter((d) => !excluded.includes(d))])]

  const visibleSymptoms = useMemo(() => {
    const s = search.trim().toLowerCase()
    if (s) return SYMPTOMS.filter((x) => x.label.toLowerCase().includes(s) || x.synonyms.some((syn) => syn.includes(s)))
    return SYMPTOMS.filter((x) => x.category === category)
  }, [search, category])

  const toggle = (id: string) => {
    if (allSymptoms.includes(id)) {
      setSelected((list) => list.filter((x) => x !== id))
      if (detected.includes(id)) setExcluded((list) => [...list, id])
    } else {
      setSelected((list) => [...list, id])
      setExcluded((list) => list.filter((x) => x !== id))
    }
  }

  const analyse = async () => {
    setBusy(true)
    try {
      const res = await aiService.checkSymptoms({ symptoms: allSymptoms, age: Number(age) || 30, gender, durationDays, severity })
      setResult(res)
      setStep(3)
      setOpenCondition(res.conditions[0]?.id ?? null)
      void history.reload(true)
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const restart = () => {
    setSelected([])
    setExcluded([])
    setText('')
    setResult(null)
    setStep(1)
  }

  return (
    <div>
      <PageHeader title="AI symptom checker" description="Tell us how you feel. The checker suggests possible conditions, how urgent it is and which doctor to see. It does not replace a doctor." />
      <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <Card className="p-4">
            <Stepper steps={STEPS} current={step} />
          </Card>

          {step === 0 && (
            <Card className="p-6">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Who is this check for?</h2>
              <p className="mt-1 text-sm text-slate-500">Age and gender change which conditions are likely. We filled these in from your profile.</p>
              <div className="mt-5 grid max-w-md gap-4 sm:grid-cols-2">
                <Input label="Age (years)" type="number" min={0} max={120} value={age} onChange={(e) => setAge(e.target.value)} />
                <Select label="Gender" value={gender} onChange={(e) => setGender(e.target.value as Gender)} options={[{ value: 'female', label: 'Female' }, { value: 'male', label: 'Male' }, { value: 'other', label: 'Other' }]} />
              </div>
              <div className="mt-6 flex justify-end">
                <Button onClick={() => setStep(1)} disabled={!age}>
                  Continue
                </Button>
              </div>
            </Card>
          )}

          {step === 1 && (
            <Card className="p-6">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">What symptoms do you have?</h2>
              <Textarea
                wrapperClassName="mt-4"
                label="Describe in your own words (optional)"
                rows={3}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="e.g. I have had fever and a bad headache since Monday, with pain behind my eyes. No cough."
              />
              {detected.length > 0 && (
                <p className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                  <Sparkles className="h-3.5 w-3.5 text-brand-600" /> Understood:
                  {detected.map((id) => (
                    <Badge key={id} tone="brand">
                      {SYMPTOM_BY_ID[id]?.label}
                    </Badge>
                  ))}
                </p>
              )}

              <div className="mt-6">
                <p className="field-label">Or pick from the list</p>
                <div className="relative mb-3 max-w-sm">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input className="field pl-9" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search symptoms" aria-label="Search symptoms" />
                </div>
                {!search && (
                  <div className="scrollbar-thin mb-3 flex gap-1.5 overflow-x-auto pb-1">
                    {SYMPTOM_CATEGORIES.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setCategory(c)}
                        className={cn('shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold', c === category ? 'bg-brand-950 text-brand-100 dark:bg-brand-300 dark:text-brand-950' : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-night-700 dark:text-slate-300')}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                )}
                <div className="flex flex-wrap gap-2">
                  {visibleSymptoms.map((s) => {
                    const on = allSymptoms.includes(s.id)
                    return (
                      <button
                        key={s.id}
                        type="button"
                        aria-pressed={on}
                        onClick={() => toggle(s.id)}
                        className={cn(
                          'rounded-full border px-3 py-1.5 text-sm transition-colors',
                          on ? 'border-brand-600 bg-brand-700 text-white dark:border-brand-400 dark:bg-brand-500 dark:text-brand-950' : 'border-line bg-white text-slate-700 hover:border-brand-400 dark:border-night-600 dark:bg-night-800 dark:text-slate-200',
                        )}
                      >
                        {s.label}
                      </button>
                    )
                  })}
                </div>
              </div>

              {allSymptoms.length > 0 && (
                <div className="mt-6 rounded-xl bg-paper p-3 dark:bg-night-900">
                  <p className="mb-2 text-xs font-semibold text-slate-500">Selected ({allSymptoms.length})</p>
                  <div className="flex flex-wrap gap-1.5">
                    {allSymptoms.map((id) => (
                      <span key={id} className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 ring-1 ring-line dark:bg-night-800 dark:text-slate-100 dark:ring-night-600">
                        {SYMPTOM_BY_ID[id]?.label}
                        <button type="button" onClick={() => toggle(id)} aria-label={`Remove ${SYMPTOM_BY_ID[id]?.label}`}>
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="mt-6 flex justify-between">
                <Button variant="ghost" icon={<ArrowLeft className="h-4 w-4" />} onClick={() => setStep(0)}>
                  Back
                </Button>
                <Button onClick={() => setStep(2)} disabled={allSymptoms.length === 0}>
                  Continue
                </Button>
              </div>
            </Card>
          )}

          {step === 2 && (
            <Card className="p-6">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">A little more detail</h2>
              <p className="mt-5 field-label">How long have you had these symptoms?</p>
              <div className="flex flex-wrap gap-2">
                {DURATIONS.map((d) => (
                  <button
                    key={d.days}
                    type="button"
                    onClick={() => setDurationDays(d.days)}
                    aria-pressed={durationDays === d.days}
                    className={cn('rounded-xl border px-4 py-2 text-sm font-medium', durationDays === d.days ? 'border-brand-600 bg-brand-50 text-brand-900 ring-2 ring-brand-500/20 dark:bg-brand-500/15 dark:text-brand-100' : 'border-line hover:bg-slate-50 dark:border-night-600 dark:hover:bg-night-700')}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
              <p className="mt-6 field-label">How bad is it?</p>
              <div className="grid gap-2 sm:grid-cols-3">
                {SEVERITIES.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSeverity(s.id)}
                    aria-pressed={severity === s.id}
                    className={cn('rounded-xl border p-3 text-left', severity === s.id ? 'border-brand-600 bg-brand-50 ring-2 ring-brand-500/20 dark:bg-brand-500/15' : 'border-line hover:bg-slate-50 dark:border-night-600 dark:hover:bg-night-700')}
                  >
                    <span className="block text-sm font-semibold text-slate-900 dark:text-white">{s.label}</span>
                    <span className="mt-0.5 block text-xs text-slate-500">{s.hint}</span>
                  </button>
                ))}
              </div>
              <div className="mt-6 flex justify-between">
                <Button variant="ghost" icon={<ArrowLeft className="h-4 w-4" />} onClick={() => setStep(1)}>
                  Back
                </Button>
                <Button onClick={analyse} loading={busy} icon={<Bot className="h-4 w-4" />}>
                  Analyse symptoms
                </Button>
              </div>
            </Card>
          )}

          {step === 3 && result && (
            <div className="space-y-6">
              {result.riskLevel === 'emergency' && (
                <div className="flex flex-wrap items-center gap-4 rounded-2xl bg-pulse-600 p-5 text-white" role="alert">
                  <AlertOctagon className="h-10 w-10 shrink-0" />
                  <div className="flex-1">
                    <p className="text-lg font-bold">This could be an emergency</p>
                    <p className="text-sm text-white/90">Warning signs: {result.redFlags.join(', ') || 'severe symptoms'}. Get medical help now.</p>
                  </div>
                  <a href="tel:108" className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 font-bold text-pulse-700">
                    <Phone className="h-4 w-4" /> Call 108
                  </a>
                </div>
              )}

              <Card className="p-6">
                <RiskMeter score={result.riskScore} level={result.riskLevel} />
                {result.advice.length > 0 && (
                  <ul className="mt-4 space-y-1.5 text-sm text-slate-600 dark:text-slate-300">
                    {result.advice.map((a) => (
                      <li key={a} className="flex gap-2">
                        <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" /> {a}
                      </li>
                    ))}
                  </ul>
                )}
              </Card>

              <Card>
                <CardHeader title="Possible conditions" description="Ranked by how well they match your symptoms" />
                <ul className="divide-y divide-line dark:divide-night-700">
                  {result.conditions.map((c, i) => {
                    const open = openCondition === c.id
                    return (
                      <li key={c.id} className="px-5 py-4">
                        <button type="button" className="flex w-full items-center gap-4 text-left" onClick={() => setOpenCondition(open ? null : c.id)} aria-expanded={open}>
                          <span className="num w-6 text-sm font-bold text-slate-400">{i + 1}</span>
                          <span className="min-w-0 flex-1">
                            <span className="flex flex-wrap items-center gap-2">
                              <span className="font-semibold text-slate-900 dark:text-white">{c.name}</span>
                              {c.urgency === 'emergency' && <Badge tone="danger">Emergency</Badge>}
                              {c.urgency === 'urgent' && <Badge tone="warning">See a doctor soon</Badge>}
                            </span>
                            <span className="mt-2 flex items-center gap-3">
                              <ProgressBar value={c.probability} className="max-w-xs" label={`${c.name} likelihood`} />
                              <span className="num text-sm font-semibold text-slate-700 dark:text-slate-200">{c.probability}%</span>
                            </span>
                          </span>
                          <ChevronDown className={cn('h-4 w-4 text-slate-400 transition-transform', open && 'rotate-180')} />
                        </button>
                        {open && (
                          <div className="mt-3 ml-10 space-y-3 text-sm">
                            <p className="text-slate-600 dark:text-slate-300">{c.description}</p>
                            <p className="text-xs text-slate-500">Matched: {c.matchedSymptoms.join(', ')}</p>
                            <div>
                              <p className="text-xs font-semibold text-slate-500">What to do</p>
                              <ul className="mt-1.5 space-y-1">
                                {c.precautions.map((p) => (
                                  <li key={p} className="flex gap-2 text-slate-700 dark:text-slate-200">
                                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" /> {p}
                                  </li>
                                ))}
                              </ul>
                            </div>
                            <p className="text-xs text-slate-500">Usually treated by: {c.specialist}</p>
                          </div>
                        )}
                      </li>
                    )
                  })}
                </ul>
              </Card>

              <Card className="flex flex-wrap items-center gap-4 p-5">
                <div className="flex-1">
                  <p className="text-xs text-slate-500">Recommended</p>
                  <p className="text-lg font-semibold text-slate-900 dark:text-white">{result.recommendedSpecialist}</p>
                </div>
                <Button variant="outline" icon={<RotateCcw className="h-4 w-4" />} onClick={restart}>
                  New check
                </Button>
                {result.recommendedDepartmentId && (
                  <Button icon={<CalendarPlus className="h-4 w-4" />} onClick={() => navigate(`/patient/book?department=${result.recommendedDepartmentId}&check=${result.id}`)}>
                    Book with a {result.riskLevel === 'emergency' ? 'specialist after emergency care' : result.recommendedSpecialist.toLowerCase()}
                  </Button>
                )}
              </Card>
              <p className="text-xs text-slate-500">
                {result.disclaimer} Engine: {result.engine}.
              </p>
            </div>
          )}
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Past checks" icon={<History className="h-5 w-5" />} />
            {history.data?.length ? (
              <ul className="divide-y divide-line dark:divide-night-700">
                {history.data.slice(0, 6).map((h) => (
                  <li key={h.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setResult(h)
                        setStep(3)
                        setOpenCondition(h.conditions[0]?.id ?? null)
                      }}
                      className="w-full px-5 py-3 text-left hover:bg-slate-50 dark:hover:bg-night-700/50"
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-semibold text-slate-900 dark:text-white">{h.conditions[0]?.name ?? 'No match'}</span>
                        <Badge tone={RISK_LEVEL[h.riskLevel].tone}>{RISK_LEVEL[h.riskLevel].label}</Badge>
                      </span>
                      <span className="mt-0.5 block text-xs text-slate-500">
                        {h.input.symptoms.length} symptoms, {timeAgo(h.createdAt)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-5 py-6 text-sm text-slate-500">Your previous checks will appear here.</p>
            )}
          </Card>
          <Card className="p-5 text-sm text-slate-600 dark:text-slate-300">
            <p className="font-semibold text-slate-900 dark:text-white">How it works</p>
            <p className="mt-2">Each condition in the knowledge base has symptoms with weights. Your symptoms are scored against every condition, adjusted for age, gender and duration, and turned into probabilities. Warning signs such as chest pain raise the risk level straight away.</p>
            <p className="mt-2">
              {env.useMock
                ? 'In this offline demo mode the scoring runs in your browser.'
                : 'The Python FastAPI service blends this with a machine-learning model (scikit-learn Logistic Regression) trained on thousands of simulated patient cases.'}
            </p>
          </Card>
        </div>
      </div>
    </div>
  )
}
