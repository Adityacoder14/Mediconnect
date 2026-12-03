import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { MailCheck } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Field'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { authService } from '@/services/auth.service'
import { getErrorMessage } from '@/utils/errors'
import { AuthShell } from './AuthShell'

export default function ForgotPassword() {
  useDocumentTitle('Reset password')
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState<{ message: string; demoResetToken?: string } | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      setSent(await authService.forgotPassword(email))
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthShell title="Forgot your password?" subtitle="Enter your email and we will send you a link to set a new one.">
      {sent ? (
        <div className="rounded-2xl border border-line bg-white p-5 dark:border-night-600 dark:bg-night-800">
          <MailCheck className="h-8 w-8 text-brand-600" />
          <p className="mt-3 font-semibold text-slate-900 dark:text-white">Check your inbox</p>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{sent.message}</p>
          {sent.demoResetToken && (
            <div className="mt-4 rounded-xl bg-paper p-3 text-sm dark:bg-night-900">
              <p className="text-xs text-slate-500">Demo mode has no email server, so here is the link the email would contain:</p>
              <Link to={`/reset-password?token=${encodeURIComponent(sent.demoResetToken)}`} className="mt-1 inline-block font-semibold text-brand-700 hover:underline dark:text-brand-300">
                Open the reset link
              </Link>
            </div>
          )}
          <Link to="/login" className="mt-5 inline-block text-sm font-semibold text-brand-700 hover:underline dark:text-brand-300">
            Back to sign in
          </Link>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <Input label="Email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" error={error || undefined} />
          <Button type="submit" size="lg" className="w-full" loading={busy}>
            Send reset link
          </Button>
          <Link to="/login" className="block text-center text-sm font-semibold text-brand-700 hover:underline dark:text-brand-300">
            Back to sign in
          </Link>
        </form>
      )}
    </AuthShell>
  )
}
