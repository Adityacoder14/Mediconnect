import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Pencil } from 'lucide-react'
import { PatientSummary } from '@/components/shared/PatientSummary'
import { RecordTimeline } from '@/components/shared/RecordTimeline'
import { VitalsChart, type VitalMetric } from '@/components/shared/VitalsChart'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { ErrorState } from '@/components/ui/EmptyState'
import { PageHeader } from '@/components/ui/PageHeader'
import { PageLoader } from '@/components/ui/Spinner'
import { Tabs } from '@/components/ui/Tabs'
import { useApi } from '@/hooks/useApi'
import { useRealtime } from '@/hooks/useRealtime'
import { patientService } from '@/services/people.service'
import { formatDateTime } from '@/utils/format'

export default function MedicalRecords() {
  const { data, loading, error, reload } = useApi(() => patientService.myRecord(), [])
  const [tab, setTab] = useState('timeline')
  const [metric, setMetric] = useState<VitalMetric>('bp')
  useRealtime(['records:changed', 'lab:changed'], () => void reload(true))

  if (loading && !data) return <PageLoader />
  if (error || !data) return <ErrorState message={error ?? 'Could not load your records.'} onRetry={() => void reload()} />

  return (
    <div>
      <PageHeader title="My medical record" description="Your electronic medical record (EMR): every visit, reading, prescription and test in one place." />
      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <Card className="h-fit p-5">
          <PatientSummary patient={data.patient} latestVitals={data.vitals[0]} />
          <Link to="/profile" className="mt-5 block">
            <Button variant="outline" size="sm" className="w-full" icon={<Pencil className="h-4 w-4" />}>
              Update allergies and details
            </Button>
          </Link>
        </Card>
        <div className="space-y-4">
          <Tabs
            value={tab}
            onChange={setTab}
            tabs={[
              { id: 'timeline', label: 'Visits', count: data.consultations.length },
              { id: 'vitals', label: 'Vitals', count: data.vitals.length },
            ]}
          />
          {tab === 'timeline' ? (
            <RecordTimeline record={data} />
          ) : (
            <Card>
              <CardHeader
                title="Readings over time"
                action={
                  <Tabs
                    value={metric}
                    onChange={(v) => setMetric(v as VitalMetric)}
                    tabs={[
                      { id: 'bp', label: 'BP' },
                      { id: 'weight', label: 'Weight' },
                      { id: 'pulse', label: 'Pulse' },
                    ]}
                  />
                }
              />
              <div className="p-4">
                <VitalsChart vitals={data.vitals} metric={metric} />
              </div>
              <div className="scrollbar-thin overflow-x-auto border-t border-line dark:border-night-700">
                <table className="w-full min-w-[640px] text-left text-sm">
                  <thead className="text-xs text-slate-500">
                    <tr>
                      <th className="px-4 py-2.5 font-semibold">Recorded</th>
                      <th className="px-4 py-2.5 font-semibold">By</th>
                      <th className="px-4 py-2.5 font-semibold">BP</th>
                      <th className="px-4 py-2.5 font-semibold">Pulse</th>
                      <th className="px-4 py-2.5 font-semibold">Temp</th>
                      <th className="px-4 py-2.5 font-semibold">SpO2</th>
                      <th className="px-4 py-2.5 font-semibold">Weight</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.vitals.slice(0, 15).map((v) => (
                      <tr key={v.id} className="num border-t border-line dark:border-night-700">
                        <td className="px-4 py-2.5">{formatDateTime(v.recordedAt)}</td>
                        <td className="px-4 py-2.5">{v.source === 'self' ? 'You' : 'Clinic'}</td>
                        <td className="px-4 py-2.5">{v.bpSystolic ? `${v.bpSystolic}/${v.bpDiastolic}` : '-'}</td>
                        <td className="px-4 py-2.5">{v.pulse ?? '-'}</td>
                        <td className="px-4 py-2.5">{v.temperature ? `${v.temperature}°F` : '-'}</td>
                        <td className="px-4 py-2.5">{v.spo2 ? `${v.spo2}%` : '-'}</td>
                        <td className="px-4 py-2.5">{v.weightKg ? `${v.weightKg} kg` : '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}
