import { useEffect, useMemo, useState } from 'react'
import { addDays, format } from 'date-fns'
import { CalendarX, Moon, Sun, Sunset } from 'lucide-react'
import { Spinner } from '@/components/ui/Spinner'
import { doctorService } from '@/services/people.service'
import type { SlotsResponse } from '@/types'
import { cn } from '@/utils/cn'
import { formatTime } from '@/utils/format'

interface SlotPickerProps {
  doctorId: string
  date: string
  time: string
  onChange: (date: string, time: string) => void
  /** when rescheduling, the current appointment's own slot counts as free */
  ignoreAppointmentId?: string
  days?: number
}

/** Pick a day from the next two weeks, then a free time slot */
export function SlotPicker({ doctorId, date, time, onChange, ignoreAppointmentId, days = 14 }: SlotPickerProps) {
  const [data, setData] = useState<SlotsResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const dates = useMemo(() => Array.from({ length: days }, (_, i) => addDays(new Date(), i)), [days])

  useEffect(() => {
    if (!doctorId || !date) return
    let alive = true
    setLoading(true)
    doctorService
      .slots(doctorId, date, ignoreAppointmentId)
      .then((d) => alive && setData(d))
      .catch(() => alive && setData({ date, onLeave: false, slots: [] }))
      .finally(() => alive && setLoading(false))
    return () => {
      alive = false
    }
  }, [doctorId, date, ignoreAppointmentId])

  const groups = useMemo(() => {
    const slots = data?.slots ?? []
    return [
      { label: 'Morning', icon: Sun, list: slots.filter((s) => Number(s.time.slice(0, 2)) < 12) },
      { label: 'Afternoon', icon: Sunset, list: slots.filter((s) => Number(s.time.slice(0, 2)) >= 12 && Number(s.time.slice(0, 2)) < 17) },
      { label: 'Evening', icon: Moon, list: slots.filter((s) => Number(s.time.slice(0, 2)) >= 17) },
    ].filter((g) => g.list.length)
  }, [data])

  return (
    <div className="space-y-4">
      <div className="scrollbar-thin -mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="listbox" aria-label="Choose a date">
        {dates.map((d) => {
          const value = format(d, 'yyyy-MM-dd')
          const active = value === date
          return (
            <button
              key={value}
              type="button"
              role="option"
              aria-selected={active}
              onClick={() => onChange(value, '')}
              className={cn(
                'flex w-16 shrink-0 flex-col items-center rounded-xl border py-2 transition-colors',
                active ? 'border-brand-600 bg-brand-700 text-white dark:border-brand-400 dark:bg-brand-500 dark:text-brand-950' : 'border-line bg-white hover:border-brand-300 dark:border-night-600 dark:bg-night-800',
              )}
            >
              <span className={cn('text-[11px] font-medium', active ? 'text-white/80 dark:text-brand-950/70' : 'text-slate-500')}>{format(d, 'EEE')}</span>
              <span className="num text-lg font-bold">{format(d, 'd')}</span>
              <span className={cn('text-[11px]', active ? 'text-white/80 dark:text-brand-950/70' : 'text-slate-500')}>{format(d, 'MMM')}</span>
            </button>
          )
        })}
      </div>

      {loading ? (
        <div className="flex justify-center py-8">
          <Spinner />
        </div>
      ) : data?.onLeave || !data?.slots.length ? (
        <div className="flex items-center gap-3 rounded-xl bg-paper px-4 py-5 text-sm text-slate-600 dark:bg-night-900 dark:text-slate-300">
          <CalendarX className="h-5 w-5 text-slate-400" />
          {data?.onLeave ? 'The doctor is on leave this day. Choose another date.' : 'No consultation hours on this day. Choose another date.'}
        </div>
      ) : (
        <div className="space-y-4">
          {groups.map((g) => (
            <div key={g.label}>
              <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                <g.icon className="h-3.5 w-3.5" /> {g.label}
              </p>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-6">
                {g.list.map((s) => (
                  <button
                    key={s.time}
                    type="button"
                    disabled={!s.available}
                    onClick={() => onChange(date, s.time)}
                    aria-pressed={time === s.time}
                    className={cn(
                      'num rounded-lg border px-2 py-2 text-sm font-semibold transition-colors',
                      time === s.time
                        ? 'border-brand-600 bg-brand-700 text-white dark:border-brand-400 dark:bg-brand-500 dark:text-brand-950'
                        : s.available
                          ? 'border-line bg-white text-slate-800 hover:border-brand-400 hover:bg-brand-50 dark:border-night-600 dark:bg-night-800 dark:text-slate-100 dark:hover:bg-night-700'
                          : 'cursor-not-allowed border-transparent bg-slate-100 text-slate-400 line-through dark:bg-night-900 dark:text-slate-600',
                    )}
                  >
                    {formatTime(s.time)}
                  </button>
                ))}
              </div>
            </div>
          ))}
          <p className="text-xs text-slate-500">Crossed-out times are already booked.</p>
        </div>
      )}
    </div>
  )
}
