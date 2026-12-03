import { Star } from 'lucide-react'
import { cn } from '@/utils/cn'

export function RatingStars({ value, size = 'sm', showValue = false, count }: { value: number; size?: 'sm' | 'md'; showValue?: boolean; count?: number }) {
  const px = size === 'sm' ? 'h-3.5 w-3.5' : 'h-5 w-5'
  return (
    <span className="inline-flex items-center gap-1" aria-label={`${value} out of 5 stars`}>
      <span className="inline-flex">
        {[1, 2, 3, 4, 5].map((i) => (
          <Star key={i} className={cn(px, i <= Math.round(value) ? 'fill-amber-400 text-amber-400' : 'fill-slate-200 text-slate-200 dark:fill-night-600 dark:text-night-600')} aria-hidden />
        ))}
      </span>
      {showValue && (
        <span className="num text-xs font-semibold text-slate-700 dark:text-slate-200">
          {value ? value.toFixed(1) : 'New'}
          {count !== undefined && count > 0 && <span className="font-normal text-slate-500"> ({count})</span>}
        </span>
      )}
    </span>
  )
}

export function RatingInput({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <div className="flex gap-1" role="radiogroup" aria-label="Rating">
      {[1, 2, 3, 4, 5].map((i) => (
        <button key={i} type="button" role="radio" aria-checked={value === i} aria-label={`${i} star${i > 1 ? 's' : ''}`} onClick={() => onChange(i)} className="rounded p-0.5">
          <Star className={cn('h-8 w-8 transition-colors', i <= value ? 'fill-amber-400 text-amber-400' : 'fill-transparent text-slate-300 hover:text-amber-300')} />
        </button>
      ))}
    </div>
  )
}
