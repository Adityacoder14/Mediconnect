import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, FilePlus2, FlaskConical, Pencil } from 'lucide-react'
import toast from 'react-hot-toast'
import { LabReportModal } from '@/components/shared/LabReportModal'
import { PatientSummary } from '@/components/shared/PatientSummary'
import { PrescriptionModal } from '@/components/shared/PrescriptionModal'
import { RecordTimeline } from '@/components/shared/RecordTimeline'
import { VitalsChart, type VitalMetric } from '@/components/shared/VitalsChart'
import { LabStatusBadge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { ErrorState } from '@/components/ui/EmptyState'
import { Modal } from '@/components/ui/Modal'
import { PageHeader } from '@/components/ui/PageHeader'
import { PageLoader } from '@/components/ui/Spinner'
import { Tabs } from '@/components/ui/Tabs'
import { TagInput } from '@/components/ui/TagInput'
import { useApi } from '@/hooks/useApi'
import { useRealtime } from '@/hooks/useRealtime'
import { labService } from '@/services/lab.service'
import { patientService } from '@/services/people.service'
import type { LabOrder, Prescription } from '@/types'
import { cn } from '@/utils/cn'
import { getErrorMessage } from '@/utils/errors'
import { formatCurrency, formatDate } from '@/utils/format'

export default function PatientDetail() {
  const { patientId = '' } = useParams()
  const { data, loading, error, reload } = useApi(() => patientService.record(patientId), [patientId])
  const tests = useApi(() => labService.tests(), [])
  const [tab, setTab] = useState('timeline')
  const [metric, setMetric] = useState<VitalMetric>('bp')
  const [rx, setRx] = useState<Prescription | null>(null)
  const [lab, setLab] = useState<LabOrder | null>(null)
  const [editOpen, setEditOpen] = useState(false)
  const [allergies, setAllergies] = useState<string[]>([])
  const [conditions, setConditions] = useState<string[]>([])
  const [orderOpen, setOrderOpen] = useState(false)
  const [orderIds, setOrderIds] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  useRealtime(['records:changed', 'lab:changed'], () => void reload(true))

  if (loading && !data) return <PageLoader />
  if (error || !data) return <ErrorState message={error ?? 'Patient not found.'} onRetry={() => void reload()} />
  const p = data.patient

  const saveClinical = async () => {
    setBusy(true)
    try {
      await patientService.update(p.id, { allergies, chronicConditions: conditions })
      toast.success('Patient record updated')
      setEditOpen(false)
      void reload(true)
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const orderTests = async () => {
    setBusy(true)
    try {
      await labService.createOrders({ patientId: p.id, testIds: orderIds, priority: 'routine' })
      toast.success('Tests sent to the lab')
      setOrderOpen(false)
      setOrderIds([])
      void reload(true)
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <PageHeader
        title={p.user?.name ?? 'Patient'}
        description={`Medical record ${p.code}`}
        actions={
          <>
            <Link to="/doctor/patients">
              <Button variant="ghost" icon={<ArrowLeft className="h-4 w-4" />}>
                Patients
              </Button>
            </Link>
            <Button variant="outline" icon={<FlaskConical className="h-4 w-4" />} onClick={() => setOrderOpen(true)}>
              Order tests
            </Button>
            <Link to={`/doctor/prescriptions/new?patient=${p.id}`}>
              <Button icon={<FilePlus2 className="h-4 w-4" />}>Write prescription</Button>
            </Link>
          </>
        }
      />
      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <Card className="h-fit p-5">
          <PatientSummary patient={p} latestVitals={data.vitals[0]} />
          <Button
            variant="outline"
            size="sm"
            className="mt-5 w-full"
            icon={<Pencil className="h-4 w-4" />}
            onClick={() => {
              setAllergies(p.allergies)
              setConditions(p.chronicConditions)
              setEditOpen(true)
            }}
          >
            Edit allergies and conditions
          </Button>
        </Card>
        <div className="space-y-4">
          <Tabs
            value={tab}
            onChange={setTab}
            tabs={[
              { id: 'timeline', label: 'Visits', count: data.consultations.length },
              { id: 'vitals', label: 'Vitals', count: data.vitals.length },
              { id: 'rx', label: 'Prescriptions', count: data.prescriptions.length },
              { id: 'labs', label: 'Lab reports', count: data.labOrders.length },
            ]}
          />
          {tab === 'timeline' && <RecordTimeline record={data} />}
          {tab === 'vitals' && (
            <Card>
              <CardHeader
                title="Trends"
                action={
                  <Tabs
                    value={metric}
                    onChange={(v) => setMetric(v as VitalMetric)}
                    tabs={[
                      { id: 'bp', label: 'BP' },
                      { id: 'weight', label: 'Weight' },
                      { id: 'pulse', label: 'Pulse' },
                      { id: 'sugar', label: 'Sugar' },
                    ]}
                  />
                }
              />
              <div className="p-4">
                <VitalsChart vitals={data.vitals} metric={metric} />
              </div>
            </Card>
          )}
          {tab === 'rx' && (
            <Card>
              <ul className="divide-y divide-line dark:divide-night-700">
                {data.prescriptions.map((r) => (
                  <li key={r.id}>
                    <button type="button" onClick={() => setRx(r)} className="flex w-full items-center gap-4 px-5 py-3.5 text-left hover:bg-slate-50 dark:hover:bg-night-700/50">
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold text-slate-900 dark:text-white">{r.diagnosis}</span>
                        <span className="block text-xs text-slate-500">
                          {r.code}, {r.doctor?.user?.name}, {formatDate(r.createdAt)}
                        </span>
                      </span>
                      <span className="text-sm text-slate-500">{r.medicines.length} medicines</span>
                    </button>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          {tab === 'labs' && (
            <Card>
              <ul className="divide-y divide-line dark:divide-night-700">
                {data.labOrders.map((o) => {
                  const flagged = o.results?.filter((r) => r.flag !== 'normal').length ?? 0
                  return (
                    <li key={o.id}>
                      <button type="button" onClick={() => setLab(o)} className="flex w-full items-center gap-4 px-5 py-3.5 text-left hover:bg-slate-50 dark:hover:bg-night-700/50">
                        <span className="min-w-0 flex-1">
                          <span className="block font-semibold text-slate-900 dark:text-white">{o.test?.name}</span>
                          <span className="block text-xs text-slate-500">
                            {o.code}, ordered {formatDate(o.orderedAt)}
                            {flagged ? <span className="font-semibold text-pulse-600">, {flagged} flagged</span> : ''}
                          </span>
                        </span>
                        <LabStatusBadge status={o.status} />
                      </button>
                    </li>
                  )
                })}
              </ul>
            </Card>
          )}
        </div>
      </div>

      <PrescriptionModal prescription={rx} onClose={() => setRx(null)} />
      <LabReportModal order={lab} onClose={() => setLab(null)} />
      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Allergies and long-term conditions"
        footer={
          <>
            <Button variant="outline" onClick={() => setEditOpen(false)}>
              Cancel
            </Button>
            <Button onClick={saveClinical} loading={busy}>
              Save
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <TagInput label="Allergies" tone="danger" value={allergies} onChange={setAllergies} />
          <TagInput label="Long-term conditions" value={conditions} onChange={setConditions} />
        </div>
      </Modal>
      <Modal
        open={orderOpen}
        onClose={() => setOrderOpen(false)}
        title={`Order lab tests for ${p.user?.name}`}
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setOrderOpen(false)}>
              Cancel
            </Button>
            <Button onClick={orderTests} loading={busy} disabled={!orderIds.length}>
              Send {orderIds.length || ''} test(s) to lab
            </Button>
          </>
        }
      >
        <div className="grid gap-2 sm:grid-cols-2">
          {(tests.data ?? []).filter((t) => t.isActive).map((t) => {
            const on = orderIds.includes(t.id)
            return (
              <label key={t.id} className={cn('flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 text-sm', on ? 'border-brand-500 bg-brand-50 dark:bg-brand-500/10' : 'border-line dark:border-night-600')}>
                <input type="checkbox" checked={on} onChange={() => setOrderIds((ids) => (on ? ids.filter((x) => x !== t.id) : [...ids, t.id]))} className="h-4 w-4 accent-brand-700" />
                <span className="flex-1 font-medium">{t.name}</span>
                <span className="num text-xs text-slate-500">{formatCurrency(t.price)}</span>
              </label>
            )
          })}
        </div>
      </Modal>
    </div>
  )
}
