import { cn } from '@/utils/cn'

export interface TabItem {
  id: string
  label: string
  count?: number
}

interface TabsProps {
  tabs: TabItem[]
  value: string
  onChange: (id: string) => void
  className?: string
}

export function Tabs({ tabs, value, onChange, className }: TabsProps) {
  return (
    <div role="tablist" className={cn('scrollbar-thin flex gap-1 overflow-x-auto', className)}>
      {tabs.map((t) => {
        const active = t.id === value
        return (
          <button
            key={t.id}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange(t.id)}
            className={cn(
              'inline-flex shrink-0 items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors',
              active
                ? 'bg-brand-700 text-white dark:bg-brand-500 dark:text-brand-950'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-night-700',
            )}
          >
            {t.label}
            {t.count !== undefined && (
              <span className={cn('num rounded-full px-1.5 text-xs', active ? 'bg-white/20' : 'bg-slate-200/70 dark:bg-night-600')}>{t.count}</span>
            )}
          </button>
        )
      })}
    </div>
  )
}
