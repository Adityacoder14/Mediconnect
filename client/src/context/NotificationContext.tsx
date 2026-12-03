/**
 * Live notifications: loads the list after login and listens for new ones
 * (Socket.IO with the real server; BroadcastChannel between tabs in mock mode).
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import toast from 'react-hot-toast'
import { NotificationToast } from '@/components/layout/NotificationToast'
import { notificationService } from '@/services/misc.service'
import { realtime } from '@/services/realtime'
import type { AppNotification } from '@/types'
import { useAuth } from './AuthContext'

interface NotificationContextValue {
  notifications: AppNotification[]
  unreadCount: number
  loading: boolean
  /** increases every time a new notification arrives (used to animate the bell) */
  pulse: number
  refresh: () => Promise<void>
  markRead: (id: string) => Promise<void>
  markAllRead: () => Promise<void>
  remove: (id: string) => Promise<void>
}

const NotificationContext = createContext<NotificationContextValue | null>(null)

function playChime() {
  try {
    const AudioCtx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    const ctx = new AudioCtx()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(880, ctx.currentTime)
    osc.frequency.setValueAtTime(1175, ctx.currentTime + 0.09)
    gain.gain.setValueAtTime(0.0001, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.06, ctx.currentTime + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.3)
    osc.connect(gain).connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + 0.32)
    setTimeout(() => void ctx.close(), 500)
  } catch {
    // sound is optional
  }
}

export function NotificationProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const [notifications, setNotifications] = useState<AppNotification[]>([])
  const [loading, setLoading] = useState(false)
  const [pulse, setPulse] = useState(0)

  const refresh = useCallback(async () => {
    if (!user) return
    setLoading(true)
    try {
      setNotifications(await notificationService.list())
    } finally {
      setLoading(false)
    }
  }, [user])

  useEffect(() => {
    if (!user) {
      setNotifications([])
      return
    }
    void refresh()
    const off = realtime.on('notification:new', (payload) => {
      const n = payload as AppNotification
      if (n.userId !== user.id) return // in mock mode every tab hears every event
      setNotifications((list) => (list.some((x) => x.id === n.id) ? list : [n, ...list]))
      setPulse((p) => p + 1)
      playChime()
      toast.custom((t) => <NotificationToast t={t} notification={n} />, { duration: 5000, id: n.id })
    })
    return off
  }, [user, refresh])

  const value = useMemo<NotificationContextValue>(
    () => ({
      notifications,
      unreadCount: notifications.filter((n) => !n.read).length,
      loading,
      pulse,
      refresh,
      markRead: async (id) => {
        setNotifications((list) => list.map((n) => (n.id === id ? { ...n, read: true } : n)))
        await notificationService.markRead(id).catch(() => undefined)
      },
      markAllRead: async () => {
        setNotifications((list) => list.map((n) => ({ ...n, read: true })))
        await notificationService.markAllRead().catch(() => undefined)
      },
      remove: async (id) => {
        setNotifications((list) => list.filter((n) => n.id !== id))
        await notificationService.remove(id).catch(() => undefined)
      },
    }),
    [notifications, loading, pulse, refresh],
  )

  return <NotificationContext.Provider value={value}>{children}</NotificationContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useNotifications(): NotificationContextValue {
  const ctx = useContext(NotificationContext)
  if (!ctx) throw new Error('useNotifications must be used inside <NotificationProvider>')
  return ctx
}
