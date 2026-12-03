import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { CornerDownLeft, Search } from 'lucide-react'
import { COMMON_NAV, NAV } from '@/config/constants'
import { useAuth } from '@/context/AuthContext'
import { cn } from '@/utils/cn'

/** Ctrl + K quick search to jump to any page */
export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [index, setIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  const items = useMemo(() => {
    if (!user) return []
    const all = [...NAV[user.role].flatMap((s) => s.items), ...COMMON_NAV]
    const q = query.trim().toLowerCase()
    return q ? all.filter((i) => i.label.toLowerCase().includes(q)) : all
  }, [user, query])

  useEffect(() => {
    if (open) {
      setQuery('')
      setIndex(0)
      setTimeout(() => inputRef.current?.focus(), 20)
    }
  }, [open])

  if (!open) return null

  const go = (to: string) => {
    onClose()
    navigate(to)
  }

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[12vh]" role="presentation">
      <div className="absolute inset-0 bg-brand-950/40 backdrop-blur-[2px]" onClick={onClose} aria-hidden />
      <div role="dialog" aria-modal="true" aria-label="Go to page" className="relative w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl dark:bg-night-800 dark:ring-1 dark:ring-night-600">
        <div className="flex items-center gap-3 border-b border-line px-4 dark:border-night-700">
          <Search className="h-4 w-4 text-slate-400" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setIndex(0)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose()
              if (e.key === 'ArrowDown') {
                e.preventDefault()
                setIndex((i) => Math.min(items.length - 1, i + 1))
              }
              if (e.key === 'ArrowUp') {
                e.preventDefault()
                setIndex((i) => Math.max(0, i - 1))
              }
              if (e.key === 'Enter' && items[index]) go(items[index].to)
            }}
            placeholder="Go to a page..."
            className="h-12 flex-1 bg-transparent text-sm outline-none dark:text-white"
            aria-label="Search pages"
          />
          <kbd className="rounded-md border border-line px-1.5 py-0.5 text-[10px] text-slate-500 dark:border-night-600">Esc</kbd>
        </div>
        <ul className="scrollbar-thin max-h-80 overflow-y-auto p-2">
          {items.length === 0 && <li className="px-3 py-6 text-center text-sm text-slate-500">No page matches "{query}".</li>}
          {items.map((item, i) => (
            <li key={item.to}>
              <button
                type="button"
                onMouseEnter={() => setIndex(i)}
                onClick={() => go(item.to)}
                className={cn('flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm', i === index ? 'bg-brand-50 text-brand-900 dark:bg-brand-500/15 dark:text-brand-100' : 'text-slate-700 dark:text-slate-200')}
              >
                <item.icon className="h-4 w-4 opacity-70" />
                <span className="flex-1">{item.label}</span>
                {i === index && <CornerDownLeft className="h-3.5 w-3.5 opacity-60" />}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>,
    document.body,
  )
}
