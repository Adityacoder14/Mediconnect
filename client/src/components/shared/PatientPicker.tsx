import { useEffect, useRef, useState } from 'react'
import { Check, Search, UserRound } from 'lucide-react'
import { Avatar } from '@/components/ui/Avatar'
import { Spinner } from '@/components/ui/Spinner'
import { useDebounce } from '@/hooks/useDebounce'
import { patientService } from '@/services/people.service'
import type { Patient } from '@/types'
import { ageFromDob, genderLabel } from '@/utils/format'

interface PatientPickerProps {
  value: Patient | null
  onChange: (p: Patient | null) => void
  label?: string
  mine?: boolean
}

/** Search patients by name, phone or patient ID and pick one */
export function PatientPicker({ value, onChange, label = 'Patient', mine }: PatientPickerProps) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Patient[]>([])
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const debounced = useDebounce(query, 250)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    let alive = true
    setLoading(true)
    patientService
      .list({ q: debounced || undefined, mine: mine ? '1' : undefined })
      .then((list) => alive && setResults(list.slice(0, 8)))
      .finally(() => alive && setLoading(false))
    return () => {
      alive = false
    }
  }, [debounced, open, mine])

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [])

  if (value) {
    const age = ageFromDob(value.dob)
    return (
      <div>
        <p className="field-label">{label}</p>
        <div className="flex items-center gap-3 rounded-xl border border-brand-300 bg-brand-50/60 px-3 py-2.5 dark:border-brand-500/40 dark:bg-brand-500/10">
          <Avatar name={value.user?.name ?? ''} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">{value.user?.name}</p>
            <p className="text-xs text-slate-500">
              {value.code}, {age !== null ? `${age} yrs, ` : ''}
              {genderLabel(value.gender)}, {value.user?.phone}
            </p>
          </div>
          <button type="button" onClick={() => onChange(null)} className="text-xs font-semibold text-brand-700 hover:underline dark:text-brand-300">
            Change
          </button>
        </div>
      </div>
    )
  }

  return (
    <div ref={ref} className="relative">
      <label className="field-label" htmlFor="patient-search">
        {label}
      </label>
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          id="patient-search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setOpen(true)
          }}
          onFocus={() => setOpen(true)}
          placeholder="Search by name, phone or patient ID"
          className="field pl-9"
          autoComplete="off"
        />
      </div>
      {open && (
        <div className="absolute z-20 mt-1 w-full overflow-hidden rounded-xl border border-line bg-white shadow-lg dark:border-night-600 dark:bg-night-800">
          {loading ? (
            <div className="flex justify-center py-4">
              <Spinner />
            </div>
          ) : results.length === 0 ? (
            <p className="flex items-center gap-2 px-3 py-4 text-sm text-slate-500">
              <UserRound className="h-4 w-4" /> No patient found. Register them first.
            </p>
          ) : (
            <ul className="scrollbar-thin max-h-64 overflow-y-auto">
              {results.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => {
                      onChange(p)
                      setOpen(false)
                      setQuery('')
                    }}
                    className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-brand-50 dark:hover:bg-night-700"
                  >
                    <Avatar name={p.user?.name ?? ''} size="xs" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-slate-900 dark:text-white">{p.user?.name}</span>
                      <span className="block text-xs text-slate-500">
                        {p.code}, {p.user?.phone}
                      </span>
                    </span>
                    <Check className="h-4 w-4 opacity-0" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
