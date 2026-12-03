import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Bell, CheckCheck } from 'lucide-react'
import { useNotifications } from '@/context/NotificationContext'
import { cn } from '@/utils/cn'
import { timeAgo } from '@/utils/format'
import { NotificationIcon } from './notificationIcons'

export function NotificationBell() {
  const { notifications, unreadCount, markRead, markAllRead, pulse } = useNotifications()
  const [open, setOpen] = useState(false)
  const [ringing, setRinging] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()

  useEffect(() => {
    if (!pulse) return
    setRinging(true)
    const t = setTimeout(() => setRinging(false), 1000)
    return () => clearTimeout(t)
  }, [pulse])

  useEffect(() => {
    if (!open) return
    const onClick = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onClick)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onClick)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ''}`}
        aria-expanded={open}
        className="relative rounded-xl p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-night-700 dark:hover:text-white"
      >
        <Bell className={cn('h-5 w-5 origin-top', ringing && 'animate-bell')} />
        {unreadCount > 0 && (
          <span className="num absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-pulse-500 px-1 text-[10px] font-bold text-white ring-2 ring-white dark:ring-night-800">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-40 mt-2 w-[min(380px,calc(100vw-1.5rem))] overflow-hidden rounded-2xl border border-line bg-white shadow-xl shadow-brand-950/10 dark:border-night-600 dark:bg-night-800">
          <div className="flex items-center justify-between border-b border-line px-4 py-3 dark:border-night-700">
            <p className="text-sm font-semibold text-slate-900 dark:text-white">Notifications</p>
            {unreadCount > 0 && (
              <button type="button" onClick={() => void markAllRead()} className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline dark:text-brand-300">
                <CheckCheck className="h-3.5 w-3.5" /> Mark all as read
              </button>
            )}
          </div>
          <ul className="scrollbar-thin max-h-96 overflow-y-auto">
            {notifications.length === 0 && <li className="px-4 py-10 text-center text-sm text-slate-500">You're all caught up.</li>}
            {notifications.slice(0, 8).map((n) => (
              <li key={n.id}>
                <button
                  type="button"
                  onClick={() => {
                    void markRead(n.id)
                    setOpen(false)
                    if (n.link) navigate(n.link)
                  }}
                  className={cn('flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-slate-50 dark:hover:bg-night-700/60', !n.read && 'bg-brand-50/60 dark:bg-brand-500/5')}
                >
                  <NotificationIcon type={n.type} className="h-8 w-8" />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="truncate text-sm font-semibold text-slate-900 dark:text-white">{n.title}</span>
                      {!n.read && <span className="h-2 w-2 shrink-0 rounded-full bg-brand-500" aria-label="Unread" />}
                    </span>
                    <span className="mt-0.5 line-clamp-2 block text-xs text-slate-600 dark:text-slate-300">{n.message}</span>
                    <span className="mt-1 block text-[11px] text-slate-400">{timeAgo(n.createdAt)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <Link to="/notifications" onClick={() => setOpen(false)} className="block border-t border-line px-4 py-2.5 text-center text-sm font-semibold text-brand-700 hover:bg-slate-50 dark:border-night-700 dark:text-brand-300 dark:hover:bg-night-700/60">
            See all notifications
          </Link>
        </div>
      )}
    </div>
  )
}
