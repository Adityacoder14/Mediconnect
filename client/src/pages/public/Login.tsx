import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Eye, EyeOff, Lock, Mail, RotateCcw } from 'lucide-react'
import toast from 'react-hot-toast'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Field'
import { ConfirmDialog } from '@/components/ui/Modal'
import { DEMO_ACCOUNTS, DEMO_PASSWORD, ROLE_HOME, ROLE_LABELS } from '@/config/constants'
import { env } from '@/config/env'
import { useAuth } from '@/context/AuthContext'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { resetDb } from '@/mock/db'
import type { User } from '@/types'
import { getErrorMessage } from '@/utils/errors'
import { AuthShell } from './AuthShell'
import { GoogleButton } from './GoogleButton'

export default function Login() {
  useDocumentTitle('Sign in')
  const { login, loginWithGoogle } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const [resetOpen, setResetOpen] = useState(false)

  const afterLogin = (user: User) => {
    toast.success(`Welcome, ${user.name.split(' ')[0]}`)
    const target = from && from.startsWith(ROLE_HOME[user.role]) ? from : ROLE_HOME[user.role]
    navigate(target, { replace: true })
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    if (!email || !password) {
      setError('Enter your email and password.')
      return
    }
    setBusy('form')
    try {
      afterLogin(await login(email, password, remember))
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setBusy(null)
    }
  }

  const quickLogin = async (demoEmail: string) => {
    setError('')
    setBusy(demoEmail)
    try {
      afterLogin(await login(demoEmail, DEMO_PASSWORD, false))
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setBusy(null)
    }
  }

  const google = async (credential: string) => {
    setBusy('google')
    try {
      afterLogin(await loginWithGoogle(credential))
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setBusy(null)
    }
  }

  return (
    <AuthShell
      title="Sign in to MediConnect"
      subtitle={
        <>
          New patient?{' '}
          <Link to="/register" className="font-semibold text-brand-700 hover:underline dark:text-brand-300">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Input label="Email" type="email" autoComplete="email" icon={<Mail className="h-4 w-4" />} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
        <Input
          label="Password"
          type={showPassword ? 'text' : 'password'}
          autoComplete="current-password"
          icon={<Lock className="h-4 w-4" />}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Your password"
          right={
            <button type="button" onClick={() => setShowPassword((s) => !s)} className="rounded-lg p-1.5 text-slate-400 hover:text-slate-700" aria-label={showPassword ? 'Hide password' : 'Show password'}>
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          }
        />
        <div className="flex items-center justify-between text-sm">
          <label className="inline-flex cursor-pointer items-center gap-2 text-slate-600 dark:text-slate-300">
            <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="h-4 w-4 rounded accent-brand-700" />
            Keep me signed in
          </label>
          <Link to="/forgot-password" className="font-semibold text-brand-700 hover:underline dark:text-brand-300">
            Forgot password?
          </Link>
        </div>
        {error && (
          <p className="rounded-xl bg-pulse-50 px-3 py-2 text-sm font-medium text-pulse-700 dark:bg-pulse-500/10 dark:text-pulse-200" role="alert">
            {error}
          </p>
        )}
        <Button type="submit" className="w-full" size="lg" loading={busy === 'form'}>
          Sign in
        </Button>
      </form>

      <div className="my-6 flex items-center gap-3 text-xs text-slate-400">
        <span className="h-px flex-1 bg-line dark:bg-night-600" /> or <span className="h-px flex-1 bg-line dark:bg-night-600" />
      </div>
      <GoogleButton onCredential={google} disabled={busy !== null} />

      {(env.useMock || env.showDemoLogins) && (
        <div className="mt-8 rounded-2xl border border-line bg-white p-4 dark:border-night-600 dark:bg-night-800">
          <p className="text-sm font-semibold text-slate-900 dark:text-white">Demo accounts</p>
          <p className="mt-0.5 text-xs text-slate-500">
            One click signs you in. Password for all: <code className="font-semibold text-slate-700 dark:text-slate-200">{DEMO_PASSWORD}</code>
          </p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {DEMO_ACCOUNTS.map((a) => (
              <Button key={a.email} variant="outline" size="sm" className="justify-start" loading={busy === a.email} disabled={busy !== null && busy !== a.email} onClick={() => quickLogin(a.email)}>
                <span className="font-semibold">{ROLE_LABELS[a.role]}</span>
                <span className="truncate font-normal text-slate-500">{a.name}</span>
              </Button>
            ))}
          </div>
          {env.useMock && (
            <button type="button" onClick={() => setResetOpen(true)} className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200">
              <RotateCcw className="h-3.5 w-3.5" /> Reset demo data
            </button>
          )}
        </div>
      )}

      <ConfirmDialog
        open={resetOpen}
        title="Reset demo data?"
        message="All changes made in this browser (bookings, prescriptions, payments) will be replaced with fresh demo data."
        confirmLabel="Reset data"
        tone="danger"
        onClose={() => setResetOpen(false)}
        onConfirm={() => {
          resetDb()
          setResetOpen(false)
          toast.success('Demo data reset')
        }}
      />
    </AuthShell>
  )
}
