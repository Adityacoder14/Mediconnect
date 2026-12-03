import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Field'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { authService } from '@/services/auth.service'
import { getErrorMessage } from '@/utils/errors'
import { AuthShell } from './AuthShell'

export default function ResetPassword() {
  useDocumentTitle('Set a new password')
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const token = params.get('token') ?? ''
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    if (password !== confirm) {
      setError('Passwords do not match.')
      return
    }
    setBusy(true)
    try {
      const res = await authService.resetPassword(token, password)
      toast.success(res.message)
      navigate('/login')
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  if (!token) {
    return (
      <AuthShell title="This link is incomplete" subtitle="Request a new password reset link.">
        <Link to="/forgot-password">
          <Button>Request a new link</Button>
        </Link>
      </AuthShell>
    )
  }

  return (
    <AuthShell title="Set a new password" subtitle="Use at least 8 characters with letters and numbers.">
      <form onSubmit={submit} className="space-y-4">
        <Input label="New password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
        <Input label="Confirm new password" type="password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" error={error || undefined} />
        <Button type="submit" size="lg" className="w-full" loading={busy}>
          Save new password
        </Button>
      </form>
    </AuthShell>
  )
}
