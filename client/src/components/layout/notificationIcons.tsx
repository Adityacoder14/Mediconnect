import { BellRing, CalendarDays, FileText, FlaskConical, ListOrdered, Receipt } from 'lucide-react'
import type { NotificationType } from '@/types'

const map = {
  appointment: { Icon: CalendarDays, cls: 'bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300' },
  prescription: { Icon: FileText, cls: 'bg-brand-100 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300' },
  lab: { Icon: FlaskConical, cls: 'bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300' },
  billing: { Icon: Receipt, cls: 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300' },
  queue: { Icon: ListOrdered, cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300' },
  system: { Icon: BellRing, cls: 'bg-slate-100 text-slate-700 dark:bg-night-700 dark:text-slate-300' },
} satisfies Record<NotificationType, unknown>

export function NotificationIcon({ type, className = 'h-9 w-9' }: { type: NotificationType; className?: string }) {
  const { Icon, cls } = map[type] ?? map.system
  return (
    <span className={`inline-flex shrink-0 items-center justify-center rounded-xl ${cls} ${className}`}>
      <Icon className="h-4 w-4" aria-hidden />
    </span>
  )
}
