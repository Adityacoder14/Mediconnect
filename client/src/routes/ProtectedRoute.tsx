import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { PageLoader } from '@/components/ui/Spinner'
import { ROLE_HOME } from '@/config/constants'
import { useAuth } from '@/context/AuthContext'
import type { Role } from '@/types'

/**
 * Guards private pages.
 *  - Not logged in      -> send to /login (and come back here afterwards)
 *  - Wrong role         -> send to /unauthorized
 * The backend checks the role again on every API call, so this is for user experience,
 * not the only line of security.
 */
export function ProtectedRoute({ roles }: { roles?: Role[] }) {
  const { user, initializing } = useAuth()
  const location = useLocation()
  if (initializing) return <PageLoader label="Checking your session" />
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  if (roles && !roles.includes(user.role)) return <Navigate to="/unauthorized" replace />
  return <Outlet />
}

/** Login and register pages: if already logged in, go to the right dashboard */
export function GuestRoute() {
  const { user, initializing } = useAuth()
  if (initializing) return <PageLoader />
  if (user) return <Navigate to={ROLE_HOME[user.role]} replace />
  return <Outlet />
}
