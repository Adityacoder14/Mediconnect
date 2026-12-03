import type { Appointment } from '@/types'
import { downloadText } from './download'

/** Creates an .ics calendar file so the patient can add the appointment to Google/Outlook calendar */
export function downloadAppointmentIcs(appt: Appointment, clinicName: string, address: string): void {
  const [y, mo, d] = appt.date.split('-').map(Number)
  const [h, mi] = appt.time.split(':').map(Number)
  const start = new Date(y, mo - 1, d, h, mi)
  const end = new Date(start.getTime() + (appt.doctor?.slotMinutes ?? 20) * 60000)
  const stamp = (dt: Date) => dt.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  const doctorName = appt.doctor?.user?.name ?? 'Doctor'
  const location = appt.type === 'video' ? appt.meetingLink ?? 'Video consultation' : `${clinicName}, ${address}`
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//MediConnect//Appointments//EN',
    'BEGIN:VEVENT',
    `UID:${appt.id}@mediconnect`,
    `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(end)}`,
    `SUMMARY:Appointment with ${doctorName} (${appt.code})`,
    `DESCRIPTION:${appt.reason || 'Consultation'}`,
    `LOCATION:${location}`,
    'BEGIN:VALARM',
    'TRIGGER:-PT1H',
    'ACTION:DISPLAY',
    'DESCRIPTION:Appointment reminder',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n')
  downloadText(ics, `${appt.code}.ics`, 'text/calendar')
}
