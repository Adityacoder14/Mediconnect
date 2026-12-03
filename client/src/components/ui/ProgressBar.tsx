import { cn } from '@/utils/cn'

interface ProgressBarProps {
  value: number // 0..100
  tone?: 'brand' | 'warning' | 'danger' | 'success'
  className?: string
  label?: string
}

const fills = { brand: 'bg-brand-600 dark:bg-brand-400', warning: 'bg-amber-500', danger: 'bg-pulse-500', success: 'bg-emerald-500' }
const tracks = { brand: 'bg-brand-100 dark:bg-brand-500/15', warning: 'bg-amber-100 dark:bg-amber-500/15', danger: 'bg-pulse-100 dark:bg-pulse-500/15', success: 'bg-emerald-100 dark:bg-emerald-500/15' }

export function ProgressBar({ value, tone = 'brand', className, label }: ProgressBarProps) {
  const v = Math.max(0, Math.min(100, value))
  return (
    <div className={cn('h-2 w-full overflow-hidden rounded-full', tracks[tone], className)} role="progressbar" aria-valuenow={Math.round(v)} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <div className={cn('h-full rounded-full transition-[width] duration-500', fills[tone])} style={{ width: `${v}%` }} />
    </div>
  )
}
