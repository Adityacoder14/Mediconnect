import { differenceInYears, format, formatDistanceToNow, isToday, isTomorrow, isYesterday, parseISO } from 'date-fns'

/** "2026-10-07" or ISO string -> Date */
export function toDate(value: string | Date): Date {
  return value instanceof Date ? value : parseISO(value)
}

/** 7 Oct 2026 */
export function formatDate(value?: string | Date): string {
  if (!value) return '-'
  return format(toDate(value), 'd MMM yyyy')
}

/** Today / Tomorrow / Wed, 9 Oct */
export function formatDay(value: string | Date): string {
  const d = toDate(value)
  if (isToday(d)) return 'Today'
  if (isTomorrow(d)) return 'Tomorrow'
  if (isYesterday(d)) return 'Yesterday'
  return format(d, 'EEE, d MMM')
}

/** 7 Oct 2026, 3:45 PM */
export function formatDateTime(value?: string | Date): string {
  if (!value) return '-'
  return format(toDate(value), 'd MMM yyyy, h:mm a')
}

/** "14:30" -> "2:30 PM" */
export function formatTime(time?: string): string {
  if (!time) return '-'
  const [h, m] = time.split(':').map(Number)
  const suffix = h >= 12 ? 'PM' : 'AM'
  const hour = h % 12 === 0 ? 12 : h % 12
  return `${hour}:${String(m).padStart(2, '0')} ${suffix}`
}

/** "5 minutes ago" */
export function timeAgo(value: string | Date): string {
  return formatDistanceToNow(toDate(value), { addSuffix: true })
}

/** 1250 -> "₹1,250" (Indian digit grouping) */
export function formatCurrency(amount: number, symbol = '₹'): string {
  return `${symbol}${Math.round(amount).toLocaleString('en-IN')}`
}

/** 12900 -> "12.9K" */
export function compactNumber(value: number): string {
  return new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 1 }).format(value)
}

export function ageFromDob(dob?: string): number | null {
  if (!dob) return null
  return differenceInYears(new Date(), toDate(dob))
}

export function initials(name = ''): string {
  const parts = name.replace(/^Dr\.?\s+/i, '').trim().split(/\s+/)
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase()
}

export function titleCase(text: string): string {
  return text.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())
}

export function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** "Rahul Verma" -> "Rahul V." (used on public screens to protect privacy) */
export function maskName(name: string): string {
  const parts = name.trim().split(/\s+/)
  if (parts.length < 2) return parts[0] ?? ''
  return `${parts[0]} ${parts[parts.length - 1][0]}.`
}

export function genderLabel(g?: string): string {
  if (g === 'male') return 'Male'
  if (g === 'female') return 'Female'
  if (g === 'other') return 'Other'
  return '-'
}

export function fileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

/** Today's date as "yyyy-MM-dd" in local time */
export function todayStr(): string {
  return format(new Date(), 'yyyy-MM-dd')
}
