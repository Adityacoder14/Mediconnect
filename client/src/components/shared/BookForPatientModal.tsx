import { useMemo, useState } from 'react'
import { format } from 'date-fns'
import { UserPlus } from 'lucide-react'
import toast from 'react-hot-toast'
import { Button } from '@/components/ui/Button'
import { Select, Textarea } from '@/components/ui/Field'
import { Modal } from '@/components/ui/Modal'
import { useApi } from '@/hooks/useApi'
import { appointmentService } from '@/services/appointment.service'
import { departmentService, doctorService } from '@/services/people.service'
import type { Appointment, AppointmentType, Patient } from '@/types'
import { getErrorMessage } from '@/utils/errors'
import { formatCurrency, formatDay, formatTime } from '@/utils/format'
import { PatientPicker } from './PatientPicker'
import { RegisterPatientModal } from './RegisterPatientModal'
import { SlotPicker } from './SlotPicker'

/** Reception books an appointment on behalf of a patient (phone call or walk-in) */
export function BookForPatientModal({ open, onClose, onBooked, initialPatient }: { open: boolean; onClose: () => void; onBooked: (a: Appointment) => void; initialPatient?: Patient | null }) {
  const departments = useApi(() => departmentService.list(), [])
  const doctors = useApi(() => doctorService.list(), [])
  const [patient, setPatient] = useState<Patient | null>(initialPatient ?? null)
  const [departmentId, setDepartmentId] = useState('')
  const [doctorId, setDoctorId] = useState('')
  const [date, setDate] = useState(format(new Date(), 'yyyy-MM-dd'))
  const [time, setTime] = useState('')
  const [type, setType] = useState<AppointmentType>('in_person')
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [registerOpen, setRegisterOpen] = useState(false)

  const doctorOptions = useMemo(() => (doctors.data ?? []).filter((d) => !departmentId || d.departmentId === departmentId), [doctors.data, departmentId])
  const doctor = doctors.data?.find((d) => d.id === doctorId)

  const submit = async () => {
    if (!patient || !doctorId || !time) return
    setBusy(true)
    try {
      const appt = await appointmentService.book({ patientId: patient.id, doctorId, date, time, type, reason })
      toast.success(`Booked ${appt.code}: ${formatDay(date)} at ${formatTime(time)}`)
      onBooked(appt)
      setTime('')
      setReason('')
      onClose()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Modal
        open={open && !registerOpen}
        onClose={onClose}
        size="xl"
        title="Book an appointment"
        description="For walk-ins and phone bookings"
        footer={
          <>
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button onClick={submit} loading={busy} disabled={!patient || !doctorId || !time}>
              {doctor && time ? `Book ${formatTime(time)} with ${doctor.user?.name}` : 'Book appointment'}
            </Button>
          </>
        }
      >
        <div className="space-y-5">
          <div className="flex items-end gap-3">
            <div className="flex-1">
              <PatientPicker value={patient} onChange={setPatient} />
            </div>
            {!patient && (
              <Button variant="secondary" icon={<UserPlus className="h-4 w-4" />} onClick={() => setRegisterOpen(true)}>
                New patient
              </Button>
            )}
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Select label="Department" value={departmentId} onChange={(e) => { setDepartmentId(e.target.value); setDoctorId(''); setTime('') }} placeholder="All departments" options={(departments.data ?? []).filter((d) => d.isActive).map((d) => ({ value: d.id, label: d.name }))} />
            <Select
              label="Doctor"
              value={doctorId}
              onChange={(e) => { setDoctorId(e.target.value); setTime(''); setType('in_person') }}
              placeholder="Choose a doctor"
              options={doctorOptions.map((d) => ({ value: d.id, label: `${d.user?.name}, ${d.specialization} (${formatCurrency(d.fee)})` }))}
            />
            <Select
              label="Type"
              value={type}
              onChange={(e) => setType(e.target.value as AppointmentType)}
              options={[{ value: 'in_person', label: 'At clinic' }, ...(doctor?.videoConsult ? [{ value: 'video', label: 'Video consultation' }] : [])]}
            />
          </div>
          {doctorId ? (
            <SlotPicker doctorId={doctorId} date={date} time={time} onChange={(d, t) => { setDate(d); setTime(t) }} />
          ) : (
            <p className="rounded-xl bg-paper px-4 py-6 text-center text-sm text-slate-500 dark:bg-night-900">Choose a doctor to see free slots.</p>
          )}
          <Textarea label="Reason for visit" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} />
        </div>
      </Modal>
      <RegisterPatientModal
        open={registerOpen}
        onClose={() => setRegisterOpen(false)}
        onCreated={(p) => setPatient(p)}
      />
    </>
  )
}
