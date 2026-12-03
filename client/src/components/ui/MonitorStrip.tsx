/**
 * The dashboard "monitor": key numbers shown like a bedside patient monitor.
 * One per dashboard, so it stays the single bold element on the page.
 */
import type { ReactNode } from 'react'
import { cn } from '@/utils/cn'
import { Skeleton } from './Spinner'

export interface MonitorReading {
  label: string
  value: ReactNode
  sub?: ReactNode
  /** 'alert' shows the reading in ECG red, e.g. pending or overdue counts */
  tone?: 'normal' | 'alert'
}

interface MonitorStripProps {
  readings: MonitorReading[]
  loading?: boolean
  title?: string
  live?: boolean
}

export function MonitorStrip({ readings, loading, title, live = true }: MonitorStripProps) {
  return (
    <section
      aria-label={title ?? 'Key numbers'}
      className="relative overflow-hidden rounded-2xl bg-brand-950 text-white ring-1 ring-brand-900 dark:bg-night-950 dark:ring-night-700"
    >
      <svg aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-8 w-full opacity-20" viewBox="0 0 600 60" preserveAspectRatio="none">
        <path
          d="M0 40 H120 L132 40 L140 18 L150 56 L160 8 L170 40 H300 L312 40 L320 22 L330 54 L340 12 L350 40 H600"
          fill="none"
          stroke="#6fc9b6"
          strokeWidth="1.5"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      {(title || live) && (
        <div className="relative flex items-center justify-between px-5 pt-4 text-xs text-brand-200/80">
          <span>{title}</span>
          {live && (
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 animate-blip rounded-full bg-brand-300" aria-hidden />
              Live
            </span>
          )}
        </div>
      )}
      <dl className={cn('relative grid grid-cols-2 divide-brand-800/70 sm:divide-x dark:divide-night-700', readings.length >= 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3')}>
        {readings.map((r) => (
          <div key={r.label} className="px-5 pt-3 pb-5">
            <dt className="text-xs font-medium text-brand-200/90">{r.label}</dt>
            <dd className={cn('num mt-1 text-3xl font-semibold tracking-tight sm:text-[34px]', r.tone === 'alert' ? 'text-[#ff8a8d]' : 'text-[#c8f5e9]')}>
              {loading ? <Skeleton className="mt-1 h-9 w-20 bg-brand-800/60 dark:bg-night-700" /> : r.value}
            </dd>
            {r.sub && <dd className="mt-1 text-xs text-brand-200/70">{r.sub}</dd>}
          </div>
        ))}
      </dl>
    </section>
  )
}
