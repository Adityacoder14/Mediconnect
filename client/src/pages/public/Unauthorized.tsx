import { Link } from 'react-router-dom'
import { ShieldAlert } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { ROLE_HOME, ROLE_LABELS } from '@/config/constants'
import { useAuth } from '@/context/AuthContext'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'

export default function Unauthorized() {
  useDocumentTitle('No access')
  const { user } = useAuth()
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-paper px-4 text-center dark:bg-night-900">
      <ShieldAlert className="h-14 w-14 text-pulse-500" />
      <h1 className="mt-4 text-2xl font-bold text-slate-900 dark:text-white">You don't have access to this page</h1>
      <p className="mt-2 max-w-md text-slate-500">
        {user ? `You are signed in as ${ROLE_LABELS[user.role].toLowerCase()}. This page belongs to another portal.` : 'Sign in with an account that has access.'}
      </p>
      <Link to={user ? ROLE_HOME[user.role] : '/login'} className="mt-6">
        <Button>{user ? 'Go to my dashboard' : 'Sign in'}</Button>
      </Link>
    </div>
  )
}
