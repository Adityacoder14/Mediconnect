import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BellOff, CheckCheck, Trash2 } from 'lucide-react'
import { NotificationIcon } from '@/components/layout/notificationIcons'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { PageHeader } from '@/components/ui/PageHeader'
import { PageLoader } from '@/components/ui/Spinner'
import { Tabs } from '@/components/ui/Tabs'
import { NOTIFICATION_LABELS } from '@/config/constants'
import { useNotifications } from '@/context/NotificationContext'
import type { NotificationType } from '@/types'
import { cn } from '@/utils/cn'
import { formatDateTime, timeAgo } from '@/utils/format'

export default function Notifications() {
  const { notifications, unreadCount, loading, markRead, markAllRead, remove } = useNotifications()
  const [tab, setTab] = useState('all')
  const navigate = useNavigate()

  const types = useMemo(() => [...new Set(notifications.map((n) => n.type))], [notifications])
  const list = notifications.filter((n) => (tab === 'all' ? true : tab === 'unread' ? !n.read : n.type === tab))

  return (
    <div>
      <PageHeader
        title="Notifications"
        description="Updates about appointments, prescriptions, lab reports and payments arrive here instantly."
        actions={
          unreadCount > 0 && (
            <Button variant="outline" icon={<CheckCheck className="h-4 w-4" />} onClick={() => void markAllRead()}>
              Mark all as read
            </Button>
          )
        }
      />
      <Tabs
        className="mb-4"
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'all', label: 'All', count: notifications.length },
          { id: 'unread', label: 'Unread', count: unreadCount },
          ...types.map((t) => ({ id: t, label: NOTIFICATION_LABELS[t as NotificationType] })),
        ]}
      />
      <Card>
        {loading && !notifications.length ? (
          <PageLoader />
        ) : list.length === 0 ? (
          <EmptyState icon={<BellOff className="h-6 w-6" />} title="No notifications here" description="When something needs your attention, it will appear here." />
        ) : (
          <ul className="divide-y divide-line dark:divide-night-700">
            {list.map((n) => (
              <li key={n.id} className={cn('flex items-start gap-4 px-5 py-4', !n.read && 'bg-brand-50/50 dark:bg-brand-500/5')}>
                <NotificationIcon type={n.type} />
                <button
                  type="button"
                  className="min-w-0 flex-1 text-left"
                  onClick={() => {
                    void markRead(n.id)
                    if (n.link) navigate(n.link)
                  }}
                >
                  <p className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
                    {n.title}
                    {!n.read && <span className="h-2 w-2 rounded-full bg-brand-500" aria-label="Unread" />}
                  </p>
                  <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-300">{n.message}</p>
                  <p className="mt-1 text-xs text-slate-400" title={formatDateTime(n.createdAt)}>
                    {timeAgo(n.createdAt)}
                  </p>
                </button>
                <Button variant="ghost" size="icon" onClick={() => void remove(n.id)} aria-label="Delete notification">
                  <Trash2 className="h-4 w-4" />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
