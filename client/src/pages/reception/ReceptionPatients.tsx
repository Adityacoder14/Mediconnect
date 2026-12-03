import { useState } from 'react'
import { CalendarPlus, UserPlus, Users } from 'lucide-react'
import { BookForPatientModal } from '@/components/shared/BookForPatientModal'
import { RegisterPatientModal } from '@/components/shared/RegisterPatientModal'
import { Avatar } from '@/components/ui/Avatar'
import { AppointmentStatusBadge, Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable } from '@/components/ui/DataTable'
import { ErrorState } from '@/components/ui/EmptyState'
import { Modal } from '@/components/ui/Modal'
import { PageHeader } from '@/components/ui/PageHeader'
import { SearchInput } from '@/components/ui/SearchInput'
import { useApi } from '@/hooks/useApi'
import { useDebounce } from '@/hooks/useDebounce'
import { appointmentService } from '@/services/appointment.service'
import { patientService } from '@/services/people.service'
import type { Patient } from '@/types'
import { ageFromDob, formatDate, formatDay, formatTime, genderLabel } from '@/utils/format'

function PatientQuickView({ patient, onClose, onBook }: { patient: Patient; onClose: () => void; onBook: () => void }) {
  const appts = useApi(() => appointmentService.list({ patientId: patient.id }), [patient.id])
  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={patient.user?.name ?? 'Patient'}
      description={`${patient.code}, registered ${formatDate(patient.createdAt)}`}
      footer={
        <Button icon={<CalendarPlus className="h-4 w-4" />} onClick={onBook}>
          Book appointment
        </Button>
      }
    >
      <dl className="grid gap-4 text-sm sm:grid-cols-3">
        <div>
          <dt className="text-xs text-slate-500">Age and sex</dt>
          <dd className="font-medium">
            {ageFromDob(patient.dob) ?? '-'} yrs, {genderLabel(patient.gender)}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">Phone</dt>
          <dd className="num font-medium">{patient.user?.phone}</dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">Blood group</dt>
          <dd className="font-medium">{patient.bloodGroup || '-'}</dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="text-xs text-slate-500">Address</dt>
          <dd className="font-medium">{patient.address || '-'}</dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">Emergency contact</dt>
          <dd className="font-medium">{patient.emergencyContact.name ? `${patient.emergencyContact.name}, ${patient.emergencyContact.phone}` : '-'}</dd>
        </div>
      </dl>
      {patient.allergies.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-1.5">
          {patient.allergies.map((a) => (
            <Badge key={a} tone="danger">
              Allergy: {a}
            </Badge>
          ))}
        </div>
      )}
      <p className="mt-6 mb-2 text-sm font-semibold text-slate-900 dark:text-white">Appointments</p>
      <ul className="divide-y divide-line rounded-xl border border-line text-sm dark:divide-night-700 dark:border-night-600">
        {(appts.data ?? []).slice(0, 6).map((a) => (
          <li key={a.id} className="flex items-center justify-between gap-3 px-3 py-2.5">
            <span>
              {formatDay(a.date)}, {formatTime(a.time)} with {a.doctor?.user?.name}
            </span>
            <AppointmentStatusBadge status={a.status} />
          </li>
        ))}
        {appts.data?.length === 0 && <li className="px-3 py-3 text-slate-500">No appointments yet</li>}
      </ul>
    </Modal>
  )
}

export default function ReceptionPatients() {
  const [q, setQ] = useState('')
  const debounced = useDebounce(q)
  const { data, loading, error, reload } = useApi(() => patientService.list({ q: debounced || undefined }), [debounced])
  const [registerOpen, setRegisterOpen] = useState(false)
  const [viewing, setViewing] = useState<Patient | null>(null)
  const [booking, setBooking] = useState<Patient | null>(null)

  return (
    <div>
      <PageHeader title="Patients" description="Find a patient by name, phone or ID, or register a new walk-in." actions={<Button icon={<UserPlus className="h-4 w-4" />} onClick={() => setRegisterOpen(true)}>Register patient</Button>} />
      <SearchInput className="mb-4 max-w-md" value={q} onChange={setQ} placeholder="Search name, phone or patient ID" />
      {error && <ErrorState message={error} onRetry={() => void reload()} />}
      <Card>
        <DataTable<Patient>
          data={data}
          loading={loading}
          rowKey={(p) => p.id}
          onRowClick={setViewing}
          empty={{ title: 'No patients found', icon: <Users className="h-6 w-6" />, action: <Button size="sm" onClick={() => setRegisterOpen(true)}>Register patient</Button> }}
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
            { key: 'phone', header: 'Phone', render: (p) => <span className="num">{p.user?.phone}</span> },
            { key: 'age', header: 'Age, sex', hideOnMobile: true, render: (p) => `${ageFromDob(p.dob) ?? '-'}, ${genderLabel(p.gender)}` },
            { key: 'since', header: 'Registered', hideOnMobile: true, sortValue: (p) => p.createdAt, render: (p) => formatDate(p.createdAt) },
            {
              key: 'book',
              header: '',
              className: 'text-right',
              render: (p) => (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={(e) => {
                    e.stopPropagation()
                    setBooking(p)
                  }}
                >
                  Book
                </Button>
              ),
            },
          ]}
        />
      </Card>
      <RegisterPatientModal open={registerOpen} onClose={() => setRegisterOpen(false)} onCreated={() => void reload(true)} />
      {viewing && <PatientQuickView patient={viewing} onClose={() => setViewing(null)} onBook={() => { setBooking(viewing); setViewing(null) }} />}
      {booking && <BookForPatientModal open initialPatient={booking} onClose={() => setBooking(null)} onBooked={() => undefined} />}
    </div>
  )
}
