import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ChevronDown, LogOut, UserRound } from 'lucide-react'
import { Avatar } from '@/components/ui/Avatar'
import { ROLE_LABELS } from '@/config/constants'
import { useAuth } from '@/context/AuthContext'

export function UserMenu() {
  const { user, logout } = useAuth()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()

  useEffect(() => {
    if (!open) return
    const onClick = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [open])

  if (!user) return null

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label="Account menu"
        className="flex items-center gap-2 rounded-xl py-1 pr-2 pl-1 hover:bg-slate-100 dark:hover:bg-night-700"
      >
        <Avatar name={user.name} src={user.avatar} size="sm" />
        <span className="hidden text-left leading-tight md:block">
          <span className="block max-w-[150px] truncate text-sm font-semibold text-slate-900 dark:text-white">{user.name}</span>
          <span className="block text-xs text-slate-500 dark:text-slate-400">{ROLE_LABELS[user.role]}</span>
        </span>
        <ChevronDown className="hidden h-4 w-4 text-slate-400 md:block" />
      </button>
      {open && (
        <div className="absolute right-0 z-40 mt-2 w-56 overflow-hidden rounded-2xl border border-line bg-white py-1.5 shadow-xl shadow-brand-950/10 dark:border-night-600 dark:bg-night-800">
          <div className="border-b border-line px-4 pt-1.5 pb-2.5 dark:border-night-700">
            <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">{user.name}</p>
            <p className="truncate text-xs text-slate-500">{user.email}</p>
          </div>
          <Link to="/profile" onClick={() => setOpen(false)} className="flex items-center gap-2.5 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-night-700">
            <UserRound className="h-4 w-4" /> My profile
          </Link>
          <button
            type="button"
            onClick={async () => {
              setOpen(false)
              await logout()
              navigate('/login')
            }}
            className="flex w-full items-center gap-2.5 px-4 py-2 text-sm text-pulse-600 hover:bg-pulse-50 dark:hover:bg-pulse-500/10"
          >
            <LogOut className="h-4 w-4" /> Log out
          </button>
        </div>
      )}
    </div>
  )
}
