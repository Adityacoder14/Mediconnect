/**
 * Keeps track of who is logged in and exposes login / logout to every page.
 *   const { user, login, logout } = useAuth()
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import toast from 'react-hot-toast'
import { authService, type RegisterData } from '@/services/auth.service'
import { onUnauthorized } from '@/services/http'
import { realtime } from '@/services/realtime'
import { tokenStorage } from '@/services/tokenStorage'
import type { Doctor, Me, Patient, User } from '@/types'

interface AuthContextValue {
  user: User | null
  patient?: Patient
  doctor?: Doctor
  /** true while we check a saved token on first load */
  initializing: boolean
  login: (email: string, password: string, remember?: boolean) => Promise<User>
  loginWithGoogle: (credential: string) => Promise<User>
  register: (data: RegisterData) => Promise<User>
  logout: () => Promise<void>
  refresh: () => Promise<void>
  setMe: (me: Me) => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [me, setMeState] = useState<Me | null>(null)
  const [initializing, setInitializing] = useState(true)

  const clearSession = useCallback(() => {
    tokenStorage.clear()
    realtime.disconnect()
    setMeState(null)
  }, [])

  const loadMe = useCallback(async () => {
    const data = await authService.me()
    setMeState(data)
    const token = tokenStorage.get()
    if (token) realtime.connect(token)
    return data
  }, [])

  // On first load: if a token was saved earlier, fetch the user it belongs to
  useEffect(() => {
    onUnauthorized(() => {
      clearSession()
      toast.error('Your session has ended. Please log in again.', { id: 'session' })
    })
    if (!tokenStorage.get()) {
      setInitializing(false)
      return
    }
    loadMe()
      .catch(() => clearSession())
      .finally(() => setInitializing(false))
  }, [clearSession, loadMe])

  const startSession = useCallback(
    async (token: string, remember: boolean) => {
      tokenStorage.set(token, remember)
      const data = await loadMe()
      return data.user
    },
    [loadMe],
  )

  const value = useMemo<AuthContextValue>(
    () => ({
      user: me?.user ?? null,
      patient: me?.patient,
      doctor: me?.doctor,
      initializing,
      login: async (email, password, remember = false) => {
        const res = await authService.login(email, password)
        return startSession(res.token, remember)
      },
      loginWithGoogle: async (credential) => {
        const res = await authService.google(credential)
        return startSession(res.token, false)
      },
      register: async (data) => {
        const res = await authService.register(data)
        return startSession(res.token, false)
      },
      logout: async () => {
        try {
          await authService.logout()
        } catch {
          // ignore: we log out locally anyway
        }
        clearSession()
      },
      refresh: async () => {
        await loadMe()
      },
      setMe: (data) => setMeState(data),
    }),
    [me, initializing, startSession, clearSession, loadMe],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
