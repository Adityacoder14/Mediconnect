import { Check } from 'lucide-react'
import { cn } from '@/utils/cn'

interface StepperProps {
  steps: string[]
  current: number
}

/** Shows progress through a multi-step form (booking, symptom checker) */
export function Stepper({ steps, current }: StepperProps) {
  return (
    <ol className="flex w-full items-center gap-2" aria-label="Progress">
      {steps.map((label, i) => {
        const done = i < current
        const active = i === current
        return (
          <li key={label} className="flex min-w-0 flex-1 items-center gap-2" aria-current={active ? 'step' : undefined}>
            <span
              className={cn(
                'num flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold',
                done && 'bg-brand-600 text-white dark:bg-brand-500 dark:text-brand-950',
                active && 'bg-brand-950 text-brand-200 ring-4 ring-brand-500/20 dark:bg-brand-300 dark:text-brand-950',
                !done && !active && 'bg-slate-200 text-slate-500 dark:bg-night-700 dark:text-slate-400',
              )}
            >
              {done ? <Check className="h-3.5 w-3.5" /> : i + 1}
            </span>
            <span className={cn('hidden truncate text-sm font-medium sm:block', active ? 'text-slate-900 dark:text-white' : 'text-slate-500 dark:text-slate-400')}>{label}</span>
            {i < steps.length - 1 && <span className={cn('h-px flex-1', done ? 'bg-brand-500' : 'bg-line dark:bg-night-600')} aria-hidden />}
          </li>
        )
      })}
    </ol>
  )
}
