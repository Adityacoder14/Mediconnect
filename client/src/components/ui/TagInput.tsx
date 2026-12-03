import { useState, type KeyboardEvent } from 'react'
import { X } from 'lucide-react'

interface TagInputProps {
  label: string
  value: string[]
  onChange: (tags: string[]) => void
  placeholder?: string
  suggestions?: string[]
  tone?: 'danger' | 'info'
}

/** Type a word and press Enter to add it as a chip (allergies, conditions, languages) */
export function TagInput({ label, value, onChange, placeholder = 'Type and press Enter', suggestions = [], tone = 'info' }: TagInputProps) {
  const [text, setText] = useState('')
  const add = (raw: string) => {
    const t = raw.trim()
    if (t && !value.some((v) => v.toLowerCase() === t.toLowerCase())) onChange([...value, t])
    setText('')
  }
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault()
      add(text)
    } else if (e.key === 'Backspace' && !text && value.length) {
      onChange(value.slice(0, -1))
    }
  }
  const chip = tone === 'danger' ? 'bg-pulse-50 text-pulse-700 ring-pulse-200 dark:bg-pulse-500/15 dark:text-pulse-200 dark:ring-pulse-500/30' : 'bg-sky-50 text-sky-800 ring-sky-200 dark:bg-sky-500/15 dark:text-sky-200 dark:ring-sky-500/30'
  const listId = `tags-${label.replace(/\W/g, '')}`
  return (
    <div>
      <label className="field-label" htmlFor={listId + '-input'}>
        {label}
      </label>
      <div className="field flex min-h-[44px] flex-wrap items-center gap-1.5 py-1.5">
        {value.map((t) => (
          <span key={t} className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-xs font-semibold ring-1 ring-inset ${chip}`}>
            {t}
            <button type="button" onClick={() => onChange(value.filter((v) => v !== t))} aria-label={`Remove ${t}`} className="opacity-70 hover:opacity-100">
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}
        <input
          id={listId + '-input'}
          list={suggestions.length ? listId : undefined}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onKey}
          onBlur={() => text && add(text)}
          placeholder={value.length ? '' : placeholder}
          className="min-w-[120px] flex-1 bg-transparent py-1 text-sm outline-none"
        />
        {suggestions.length > 0 && (
          <datalist id={listId}>
            {suggestions.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        )}
      </div>
    </div>
  )
}
