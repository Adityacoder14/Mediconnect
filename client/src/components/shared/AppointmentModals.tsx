import { useState } from 'react'
import toast from 'react-hot-toast'
import { Button } from '@/components/ui/Button'
import { Textarea } from '@/components/ui/Field'
import { ConfirmDialog, Modal } from '@/components/ui/Modal'
import { appointmentService } from '@/services/appointment.service'
import type { Appointment } from '@/types'
import { getErrorMessage } from '@/utils/errors'
import { formatDay, formatTime } from '@/utils/format'
import { RatingInput } from './RatingStars'
import { SlotPicker } from './SlotPicker'

export function CancelAppointmentModal({ appointment, onClose, onDone }: { appointment: Appointment | null; onClose: () => void; onDone: (a: Appointment) => void }) {
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  if (!appointment) return null
  const submit = async () => {
    setBusy(true)
    try {
      const updated = await appointmentService.setStatus(appointment.id, 'cancelled', reason || 'Cancelled')
      toast.success('Appointment cancelled')
      onDone(updated)
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }
  return (
    <ConfirmDialog
      open
      title="Cancel this appointment?"
      message={`${appointment.doctor?.user?.name ?? 'Doctor'}, ${formatDay(appointment.date)} at ${formatTime(appointment.time)} (${appointment.code}). The slot will be released for other patients.`}
      confirmLabel="Cancel appointment"
      tone="danger"
      loading={busy}
      onConfirm={submit}
      onClose={onClose}
    >
      <Textarea label="Reason (optional)" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Feeling better" />
    </ConfirmDialog>
  )
}

export function RescheduleModal({ appointment, onClose, onDone }: { appointment: Appointment | null; onClose: () => void; onDone: (a: Appointment) => void }) {
  const [date, setDate] = useState(appointment?.date ?? '')
  const [time, setTime] = useState('')
  const [busy, setBusy] = useState(false)
  if (!appointment) return null
  const submit = async () => {
    setBusy(true)
    try {
      const updated = await appointmentService.reschedule(appointment.id, date, time)
      toast.success(`Moved to ${formatDay(date)} at ${formatTime(time)}`)
      onDone(updated)
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title="Reschedule appointment"
      description={`${appointment.doctor?.user?.name}, currently ${formatDay(appointment.date)} at ${formatTime(appointment.time)}`}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Keep current time
          </Button>
          <Button onClick={submit} disabled={!date || !time} loading={busy}>
            Move appointment
          </Button>
        </>
      }
    >
      <SlotPicker
        doctorId={appointment.doctorId}
        date={date}
        time={time}
        ignoreAppointmentId={appointment.id}
        onChange={(d, t) => {
          setDate(d)
          setTime(t)
        }}
      />
    </Modal>
  )
}

export function RateVisitModal({ appointment, onClose, onDone }: { appointment: Appointment | null; onClose: () => void; onDone: (a: Appointment) => void }) {
  const [stars, setStars] = useState(0)
  const [comment, setComment] = useState('')
  const [busy, setBusy] = useState(false)
  if (!appointment) return null
  const submit = async () => {
    setBusy(true)
    try {
      const updated = await appointmentService.rate(appointment.id, stars, comment)
      toast.success('Thanks for your feedback')
      onDone(updated)
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal
      open
      onClose={onClose}
      size="sm"
      title={`Rate your visit with ${appointment.doctor?.user?.name}`}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Later
          </Button>
          <Button onClick={submit} disabled={!stars} loading={busy}>
            Submit rating
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <RatingInput value={stars} onChange={setStars} />
        <Textarea label="Comment (optional)" rows={3} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="What went well? What could be better?" />
      </div>
    </Modal>
  )
}
