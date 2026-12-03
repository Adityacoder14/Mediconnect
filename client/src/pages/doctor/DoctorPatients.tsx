import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Users } from 'lucide-react'
import { Avatar } from '@/components/ui/Avatar'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { DataTable } from '@/components/ui/DataTable'
import { ErrorState } from '@/components/ui/EmptyState'
import { PageHeader } from '@/components/ui/PageHeader'
import { SearchInput } from '@/components/ui/SearchInput'
import { useApi } from '@/hooks/useApi'
import { useDebounce } from '@/hooks/useDebounce'
import { patientService } from '@/services/people.service'
import type { Patient } from '@/types'
import { ageFromDob, genderLabel } from '@/utils/format'

export default function DoctorPatients() {
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const [scope, setScope] = useState<'mine' | 'all'>('mine')
  const debounced = useDebounce(q)
  const { data, loading, error, reload } = useApi(() => patientService.list({ q: debounced || undefined, mine: scope === 'mine' ? '1' : undefined }), [debounced, scope])
  const rows = useMemo(() => data ?? [], [data])

  return (
    <div>
      <PageHeader title="Patients" description="Open any patient's complete medical record: visits, vitals, prescriptions and lab reports." />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SearchInput className="w-full max-w-sm" value={q} onChange={setQ} placeholder="Search name, phone or patient ID" />
        <div className="inline-flex rounded-xl bg-white p-1 ring-1 ring-line dark:bg-night-800 dark:ring-night-600">
          {(['mine', 'all'] as const).map((s) => (
            <button key={s} type="button" onClick={() => setScope(s)} className={`rounded-lg px-3 py-1.5 text-sm font-medium ${scope === s ? 'bg-brand-700 text-white dark:bg-brand-500 dark:text-brand-950' : 'text-slate-600 dark:text-slate-300'}`}>
              {s === 'mine' ? 'My patients' : 'All patients'}
            </button>
          ))}
        </div>
      </div>
      {error && <ErrorState message={error} onRetry={() => void reload()} />}
      <Card>
        <DataTable<Patient>
          data={rows}
          loading={loading}
          rowKey={(p) => p.id}
          onRowClick={(p) => navigate(`/doctor/patients/${p.id}`)}
          empty={{ title: 'No patients found', icon: <Users className="h-6 w-6" /> }}
          columns={[
            {
              key: 'name',
              header: 'Patient',
              sortValue: (p) => p.user?.name ?? '',
              render: (p) => (
                <div className="flex items-center gap-3">
                  <Avatar name={p.user?.name ?? ''} src={p.user?.avatar} />
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">{p.user?.name}</p>
                    <p className="text-xs text-slate-500">{p.code}</p>
                  </div>
                </div>
              ),
            },
            { key: 'age', header: 'Age, sex', sortValue: (p) => ageFromDob(p.dob) ?? 0, render: (p) => `${ageFromDob(p.dob) ?? '-'} yrs, ${genderLabel(p.gender)}` },
            { key: 'phone', header: 'Phone', hideOnMobile: true, render: (p) => <span className="num">{p.user?.phone}</span> },
            { key: 'blood', header: 'Blood', hideOnMobile: true, render: (p) => p.bloodGroup || '-' },
            {
              key: 'conditions',
              header: 'Conditions and allergies',
              render: (p) => (
                <div className="flex flex-wrap gap-1">
                  {p.chronicConditions.slice(0, 2).map((c) => (
                    <Badge key={c} tone="info">
                      {c}
                    </Badge>
                  ))}
                  {p.allergies.map((a) => (
                    <Badge key={a} tone="danger">
                      {a}
                    </Badge>
                  ))}
                  {!p.chronicConditions.length && !p.allergies.length && <span className="text-xs text-slate-400">None recorded</span>}
                </div>
              ),
            },
          ]}
        />
      </Card>
    </div>
  )
}
