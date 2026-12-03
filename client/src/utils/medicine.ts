import { addDays, differenceInCalendarDays, parseISO } from 'date-fns'
import type { DoseSlot, Medicine, Prescription } from '@/types'

/** "5 days" -> 5, "2 weeks" -> 14, "1 month" -> 30 */
export function durationDays(duration: string): number {
  const m = duration.match(/(\d+)\s*(day|d\b|week|wk|month|mth)/i)
  if (!m) return 0
  const n = Number(m[1])
  const unit = m[2].toLowerCase()
  if (unit.startsWith('w')) return n * 7
  if (unit.startsWith('m')) return n * 30
  return n
}

export interface DosePlan {
  slots: DoseSlot[]
  weekly: boolean
  asNeeded: boolean
}

/** Works out when a medicine is taken from its frequency text ("1-0-1", "Once a week", "SOS") */
export function dosePlan(frequency: string): DosePlan {
  const f = frequency.toLowerCase()
  if (/sos|when needed|as needed/.test(f)) return { slots: [], weekly: false, asNeeded: true }
  if (/week/.test(f)) return { slots: ['morning'], weekly: true, asNeeded: false }
  const p = f.match(/([0-2½])\s*-\s*([0-2½])\s*-\s*([0-2½])(?:\s*-\s*([0-2½]))?/)
  if (p) {
    const slots: DoseSlot[] = []
    if (p[1] !== '0') slots.push('morning')
    if (p[2] !== '0') slots.push('afternoon')
    if (p[3] !== '0' || (p[4] && p[4] !== '0')) slots.push('night')
    return { slots, weekly: false, asNeeded: false }
  }
  if (/four|thrice|three|tds|tid/.test(f)) return { slots: ['morning', 'afternoon', 'night'], weekly: false, asNeeded: false }
  if (/twice|bd|bid/.test(f)) return { slots: ['morning', 'night'], weekly: false, asNeeded: false }
  if (/night|bed/.test(f)) return { slots: ['night'], weekly: false, asNeeded: false }
  if (/afternoon/.test(f)) return { slots: ['afternoon'], weekly: false, asNeeded: false }
  return { slots: ['morning'], weekly: false, asNeeded: false }
}

/** The last day a prescription's longest medicine course runs */
export function prescriptionEnd(rx: Prescription): Date {
  const longest = Math.max(1, ...rx.medicines.map((m) => durationDays(m.duration)))
  return addDays(parseISO(rx.createdAt), longest - 1)
}

export function isMedicineActive(rx: Prescription, med: Medicine, on: Date = new Date()): boolean {
  const start = parseISO(rx.createdAt)
  const days = durationDays(med.duration) || 1
  const diff = differenceInCalendarDays(on, start)
  return diff >= 0 && diff < days
}

export function isPrescriptionActive(rx: Prescription, on: Date = new Date()): boolean {
  return rx.medicines.some((m) => isMedicineActive(rx, m, on))
}

/** Is a weekly medicine due on this date? (same weekday as the prescription) */
export function weeklyDue(rx: Prescription, on: Date): boolean {
  return parseISO(rx.createdAt).getDay() === on.getDay()
}

export const SLOT_INFO: Record<DoseSlot, { label: string; time: string; hour: number }> = {
  morning: { label: 'Morning', time: '8:00 AM', hour: 8 },
  afternoon: { label: 'Afternoon', time: '2:00 PM', hour: 14 },
  night: { label: 'Night', time: '9:00 PM', hour: 21 },
}
