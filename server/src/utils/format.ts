import { format } from 'date-fns'

/** "14:30" -> "2:30 PM" */
export function formatTime(time?: string): string {
  if (!time) return '-'
  const [h, m] = time.split(':').map(Number)
  const suffix = h >= 12 ? 'PM' : 'AM'
  const hour = h % 12 === 0 ? 12 : h % 12
  return `${hour}:${String(m).padStart(2, '0')} ${suffix}`
}

/** "Rahul Verma" -> "Rahul V." (used on public screens) */
export function maskName(name: string): string {
  const parts = name.trim().split(/\s+/)
  if (parts.length < 2) return parts[0] ?? ''
  return `${parts[0]} ${parts[parts.length - 1][0]}.`
}

export function rupees(n: number): string {
  return `₹${n.toLocaleString('en-IN')}`
}

/** Today's date in the clinic time zone, "yyyy-MM-dd" */
export function todayStr(): string {
  return format(new Date(), 'yyyy-MM-dd')
}

export function nowTime(): string {
  return format(new Date(), 'HH:mm')
}

export function nowIso(): string {
  return new Date().toISOString()
}

export function toMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number)
  return h * 60 + m
}

export function fromMinutes(total: number): string {
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}
