import toast, { type Toast } from 'react-hot-toast'
import { Link } from 'react-router-dom'
import { X } from 'lucide-react'
import type { AppNotification } from '@/types'
import { NotificationIcon } from './notificationIcons'

/** The pop-up shown when a live notification arrives */
export function NotificationToast({ t, notification }: { t: Toast; notification: AppNotification }) {
  return (
    <div
      className={`pointer-events-auto flex w-[360px] max-w-[calc(100vw-2rem)] items-start gap-3 rounded-2xl border border-line bg-white p-3.5 shadow-xl shadow-brand-950/10 transition-all dark:border-night-600 dark:bg-night-800 ${
        t.visible ? 'translate-y-0 opacity-100' : '-translate-y-2 opacity-0'
      }`}
      role="status"
    >
      <NotificationIcon type={notification.type} />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-slate-900 dark:text-white">{notification.title}</p>
        <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-300">{notification.message}</p>
        {notification.link && (
          <Link to={notification.link} onClick={() => toast.dismiss(t.id)} className="mt-1.5 inline-block text-xs font-semibold text-brand-700 hover:underline dark:text-brand-300">
            Open
          </Link>
        )}
      </div>
      <button type="button" onClick={() => toast.dismiss(t.id)} aria-label="Dismiss" className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-night-700">
        <X className="h-4 w-4" />
      </button>
    </div>
  )
}
