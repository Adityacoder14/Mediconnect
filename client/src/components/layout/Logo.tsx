import { cn } from '@/utils/cn'

/** The ECG-trace mark + wordmark */
export function Logo({ className, light = false, compact = false }: { className?: string; light?: boolean; compact?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <svg viewBox="0 0 64 64" className="h-8 w-8 shrink-0" aria-hidden>
        <rect width="64" height="64" rx="16" className={light ? 'fill-brand-800' : 'fill-brand-900'} />
        <path d="M8 34h12l5-12 8 24 6-16 4 4h13" fill="none" stroke="#6fc9b6" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {!compact && (
        <span className={cn('text-[17px] font-extrabold tracking-tight', light ? 'text-white' : 'text-brand-950 dark:text-white')}>
          Medi<span className={light ? 'text-brand-300' : 'text-brand-600 dark:text-brand-300'}>Connect</span>
        </span>
      )}
    </span>
  )
}
