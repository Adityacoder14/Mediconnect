import { useState } from 'react'
import { addDays, format } from 'date-fns'
import { Download, Video } from 'lucide-react'
import { AppointmentStatusBadge, Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable } from '@/components/ui/DataTable'
import { ErrorState } from '@/components/ui/EmptyState'
import { Input, Select } from '@/components/ui/Field'
import { PageHeader } from '@/components/ui/PageHeader'
import { SearchInput } from '@/components/ui/SearchInput'
import { APPOINTMENT_STATUS } from '@/config/constants'
import { useApi } from '@/hooks/useApi'
import { useDebounce } from '@/hooks/useDebounce'
import { appointmentService } from '@/services/appointment.service'
import { doctorService } from '@/services/people.service'
import type { Appointment, AppointmentStatus } from '@/types'
import { exportCsv } from '@/utils/csv'
import { formatDate, formatTime } from '@/utils/format'

export default function AdminAppointments() {
  const [from, setFrom] = useState(format(addDays(new Date(), -30), 'yyyy-MM-dd'))
  const [to, setTo] = useState(format(addDays(new Date(), 14), 'yyyy-MM-dd'))
  const [doctorId, setDoctorId] = useState('')
  const [status, setStatus] = useState('')
  const [q, setQ] = useState('')
  const debounced = useDebounce(q)
  const doctors = useApi(() => doctorService.list({ all: '1' }), [])
  const { data, loading, error, reload } = useApi(() => appointmentService.list({ from, to, doctorId: doctorId || undefined, status: status || undefined, q: debounced || undefined }), [from, to, doctorId, status, debounced])

  return (
    <div>
      <PageHeader
        title="All appointments"
        description="Search every booking across doctors and export them for reports."
        actions={
          <Button
            variant="outline"
            icon={<Download className="h-4 w-4" />}
            disabled={!data?.length}
            onClick={() =>
              exportCsv(`appointments-${from}-to-${to}`, data ?? [], [
                { header: 'Booking ID', value: (a) => a.code },
                { header: 'Date', value: (a) => a.date },
                { header: 'Time', value: (a) => a.time },
                { header: 'Patient', value: (a) => a.patient?.user?.name },
                { header: 'Patient ID', value: (a) => a.patient?.code },
                { header: 'Doctor', value: (a) => a.doctor?.user?.name },
                { header: 'Department', value: (a) => a.doctor?.department?.name },
                { header: 'Type', value: (a) => a.type },
                { header: 'Status', value: (a) => APPOINTMENT_STATUS[a.status].label },
                { header: 'Reason', value: (a) => a.reason },
                { header: 'Rating', value: (a) => a.rating?.stars },
              ])
            }
          >
            Export CSV
          </Button>
        }
      />
      <Card className="mb-4 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
        <Input label="From" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        <Input label="To" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        <Select label="Doctor" value={doctorId} onChange={(e) => setDoctorId(e.target.value)} placeholder="All doctors" options={(doctors.data ?? []).map((d) => ({ value: d.id, label: d.user?.name ?? '' }))} />
        <Select label="Status" value={status} onChange={(e) => setStatus(e.target.value)} placeholder="Any status" options={(Object.keys(APPOINTMENT_STATUS) as AppointmentStatus[]).map((s) => ({ value: s, label: APPOINTMENT_STATUS[s].label }))} />
        <div>
          <p className="field-label">Search</p>
          <SearchInput value={q} onChange={setQ} placeholder="Patient, doctor or ID" />
        </div>
      </Card>
      {error && <ErrorState message={error} onRetry={() => void reload()} />}
      <Card>
        <DataTable<Appointment>
          data={data}
          loading={loading}
          rowKey={(a) => a.id}
          pageSize={15}
          initialSort={{ key: 'when', dir: 'desc' }}
          empty={{ title: 'No appointments match these filters' }}
          columns={[
            { key: 'code', header: 'Booking', sortValue: (a) => a.code, render: (a) => <span className="num font-semibold">{a.code}</span> },
            { key: 'when', header: 'When', sortValue: (a) => a.date + a.time, render: (a) => `${formatDate(a.date)}, ${formatTime(a.time)}` },
            { key: 'patient', header: 'Patient', sortValue: (a) => a.patient?.user?.name ?? '', render: (a) => <span className="font-medium text-slate-900 dark:text-white">{a.patient?.user?.name}</span> },
            { key: 'doctor', header: 'Doctor', sortValue: (a) => a.doctor?.user?.name ?? '', hideOnMobile: true, render: (a) => a.doctor?.user?.name },
            { key: 'type', header: 'Type', hideOnMobile: true, render: (a) => (a.type === 'video' ? <Badge tone="brand"><Video className="h-3 w-3" /> Video</Badge> : 'Clinic') },
            { key: 'status', header: 'Status', sortValue: (a) => a.status, render: (a) => <AppointmentStatusBadge status={a.status} /> },
          ]}
        />
      </Card>
    </div>
  )
}
