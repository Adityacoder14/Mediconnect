import { useMemo, useState, type FormEvent } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { VitalsChart, type VitalMetric } from '@/components/shared/VitalsChart'
import { VitalsForm, vitalsDraftToNumbers, type VitalsDraft } from '@/components/shared/VitalsForm'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { PageHeader } from '@/components/ui/PageHeader'
import { Tabs } from '@/components/ui/Tabs'
import { useAuth } from '@/context/AuthContext'
import { useApi } from '@/hooks/useApi'
import { vitalsService } from '@/services/clinical.service'
import { getErrorMessage } from '@/utils/errors'
import { formatDateTime } from '@/utils/format'

function bpCategory(sys?: number, dia?: number): { label: string; tone: 'success' | 'warning' | 'danger' | 'info' } | null {
  if (!sys || !dia) return null
  if (sys >= 180 || dia >= 120) return { label: 'Hypertensive crisis', tone: 'danger' }
  if (sys >= 140 || dia >= 90) return { label: 'High (stage 2)', tone: 'danger' }
  if (sys >= 130 || dia >= 80) return { label: 'High (stage 1)', tone: 'warning' }
  if (sys >= 120) return { label: 'Elevated', tone: 'warning' }
  if (sys < 90 || dia < 60) return { label: 'Low', tone: 'info' }
  return { label: 'Normal', tone: 'success' }
}

function bmiCategory(bmi: number): { label: string; tone: 'success' | 'warning' | 'danger' | 'info' } {
  // Asian cut-offs used in India (WHO expert consultation)
  if (bmi < 18.5) return { label: 'Underweight', tone: 'info' }
  if (bmi < 23) return { label: 'Healthy', tone: 'success' }
  if (bmi < 25) return { label: 'Overweight', tone: 'warning' }
  return { label: 'Obese', tone: 'danger' }
}

export default function HealthTracker() {
  const { patient } = useAuth()
  const { data, setData, reload } = useApi(() => vitalsService.list(), [])
  const [draft, setDraft] = useState<VitalsDraft>({})
  const [metric, setMetric] = useState<VitalMetric>('bp')
  const [busy, setBusy] = useState(false)
  const [height, setHeight] = useState(String(patient?.heightCm ?? ''))

  const latestWeight = data?.find((v) => v.weightKg)?.weightKg
  const latestBp = data?.find((v) => v.bpSystolic)
  const bmi = useMemo(() => {
    const h = Number(height) / 100
    return latestWeight && h ? latestWeight / (h * h) : null
  }, [height, latestWeight])

  const add = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    try {
      const v = await vitalsService.add(vitalsDraftToNumbers(draft))
      setData((list) => [v, ...(list ?? [])])
      setDraft({})
      toast.success('Reading saved')
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const remove = async (id: string) => {
    try {
      await vitalsService.remove(id)
      setData((list) => list?.filter((v) => v.id !== id) ?? null)
    } catch (err) {
      toast.error(getErrorMessage(err))
      void reload(true)
    }
  }

  const cat = bpCategory(latestBp?.bpSystolic, latestBp?.bpDiastolic)

  return (
    <div>
      <PageHeader title="Health tracker" description="Log blood pressure, sugar and weight at home. Your doctor sees these readings next to the clinic's." />
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <Card>
            <CardHeader title="Add a reading" description="Fill in only what you measured." />
            <form onSubmit={add} className="space-y-4 p-5">
              <VitalsForm value={draft} onChange={setDraft} only={['bpSystolic', 'bpDiastolic', 'pulse', 'bloodSugar', 'weightKg', 'temperature', 'spo2']} />
              <div className="flex justify-end">
                <Button type="submit" icon={<Plus className="h-4 w-4" />} loading={busy} disabled={!Object.values(draft).some(Boolean)}>
                  Save reading
                </Button>
              </div>
            </form>
          </Card>
          <Card>
            <CardHeader
              title="Trends"
              action={
                <Tabs
                  value={metric}
                  onChange={(v) => setMetric(v as VitalMetric)}
                  tabs={[
                    { id: 'bp', label: 'Blood pressure' },
                    { id: 'sugar', label: 'Sugar' },
                    { id: 'weight', label: 'Weight' },
                    { id: 'pulse', label: 'Pulse' },
                  ]}
                />
              }
            />
            <div className="p-4">{data && <VitalsChart vitals={data} metric={metric} />}</div>
          </Card>
          <Card>
            <CardHeader title="All readings" />
            <ul className="divide-y divide-line dark:divide-night-700">
              {(data ?? []).slice(0, 20).map((v) => (
                <li key={v.id} className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm">
                  <span className="w-44 shrink-0 text-slate-500">{formatDateTime(v.recordedAt)}</span>
                  <span className="num flex-1 text-slate-800 dark:text-slate-100">
                    {[v.bpSystolic && `BP ${v.bpSystolic}/${v.bpDiastolic}`, v.pulse && `Pulse ${v.pulse}`, v.bloodSugar && `Sugar ${v.bloodSugar}`, v.weightKg && `${v.weightKg} kg`, v.temperature && `${v.temperature}°F`, v.spo2 && `SpO2 ${v.spo2}%`].filter(Boolean).join(', ')}
                  </span>
                  <Badge tone={v.source === 'self' ? 'neutral' : 'brand'}>{v.source === 'self' ? 'Home' : 'Clinic'}</Badge>
                  {v.source === 'self' && (
                    <Button variant="ghost" size="icon" onClick={() => void remove(v.id)} aria-label="Delete reading">
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          </Card>
        </div>
        <div className="space-y-6">
          <Card className="p-5">
            <p className="text-sm font-semibold text-slate-900 dark:text-white">Latest blood pressure</p>
            <p className="num mt-2 text-4xl font-bold text-slate-900 dark:text-white">
              {latestBp ? `${latestBp.bpSystolic}/${latestBp.bpDiastolic}` : '-'} <span className="text-base font-medium text-slate-400">mmHg</span>
            </p>
            {cat && (
              <Badge tone={cat.tone} className="mt-2">
                {cat.label}
              </Badge>
            )}
            <p className="mt-3 text-xs text-slate-500">Categories follow the 2017 ACC/AHA guideline. A single high reading is not a diagnosis.</p>
          </Card>
          <Card className="p-5">
            <p className="text-sm font-semibold text-slate-900 dark:text-white">Body mass index (BMI)</p>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs text-slate-500" htmlFor="bmi-height">
                  Height (cm)
                </label>
                <input id="bmi-height" type="number" className="field num py-2" value={height} onChange={(e) => setHeight(e.target.value)} />
              </div>
              <div>
                <p className="mb-1 text-xs text-slate-500">Latest weight</p>
                <p className="num py-2 font-semibold">{latestWeight ? `${latestWeight} kg` : 'Add a reading'}</p>
              </div>
            </div>
            {bmi && (
              <div className="mt-4">
                <p className="num text-3xl font-bold text-slate-900 dark:text-white">{bmi.toFixed(1)}</p>
                <Badge tone={bmiCategory(bmi).tone} className="mt-1">
                  {bmiCategory(bmi).label}
                </Badge>
                <p className="mt-2 text-xs text-slate-500">Uses Asian BMI cut-offs: healthy is 18.5 to 22.9.</p>
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  )
}
