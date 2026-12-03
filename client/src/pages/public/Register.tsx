import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { Button } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Field'
import { ProgressBar } from '@/components/ui/ProgressBar'
import { useAuth } from '@/context/AuthContext'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import type { Gender } from '@/types'
import { getErrorMessage } from '@/utils/errors'
import { todayStr } from '@/utils/format'
import { AuthShell } from './AuthShell'
import { GoogleButton } from './GoogleButton'
import { passwordStrength } from './passwordStrength'

interface FormState {
  name: string
  email: string
  phone: string
  gender: Gender | ''
  dob: string
  password: string
  confirm: string
  terms: boolean
}

export default function Register() {
  useDocumentTitle('Create account')
  const { register, loginWithGoogle } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState<FormState>({ name: '', email: '', phone: '', gender: '', dob: '', password: '', confirm: '', terms: false })
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({})
  const [serverError, setServerError] = useState('')
  const [busy, setBusy] = useState(false)
  const strength = passwordStrength(form.password)

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((f) => ({ ...f, [key]: value }))

  const validate = () => {
    const e: Partial<Record<keyof FormState, string>> = {}
    if (form.name.trim().length < 3) e.name = 'Enter your full name.'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) e.email = 'Enter a valid email address.'
    if (!/^[6-9]\d{9}$/.test(form.phone.replace(/\D/g, '').slice(-10))) e.phone = 'Enter a 10-digit Indian mobile number.'
    if (!form.gender) e.gender = 'Choose one.'
    if (!form.dob) e.dob = 'Enter your date of birth.'
    if (form.password.length < 8 || !/[A-Za-z]/.test(form.password) || !/\d/.test(form.password)) e.password = 'Use at least 8 characters with letters and numbers.'
    if (form.confirm !== form.password) e.confirm = 'Passwords do not match.'
    if (!form.terms) e.terms = 'Please accept to continue.'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const submit = async (ev: FormEvent) => {
    ev.preventDefault()
    setServerError('')
    if (!validate()) return
    setBusy(true)
    try {
      const user = await register({ name: form.name, email: form.email, phone: form.phone, password: form.password, gender: form.gender as Gender, dob: form.dob })
      toast.success(`Welcome to MediConnect, ${user.name.split(' ')[0]}`)
      navigate('/patient', { replace: true })
    } catch (err) {
      setServerError(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthShell
      title="Create your patient account"
      subtitle={
        <>
          Already registered?{' '}
          <Link to="/login" className="font-semibold text-brand-700 hover:underline dark:text-brand-300">
            Sign in
          </Link>
        </>
      }
    >
      <GoogleButton
        onCredential={async (c) => {
          try {
            await loginWithGoogle(c)
            navigate('/patient', { replace: true })
          } catch (err) {
            setServerError(getErrorMessage(err))
          }
        }}
      />
      <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
        <span className="h-px flex-1 bg-line dark:bg-night-600" /> or with email <span className="h-px flex-1 bg-line dark:bg-night-600" />
      </div>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Input label="Full name" required value={form.name} onChange={(e) => set('name', e.target.value)} error={errors.name} autoComplete="name" />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Email" type="email" required value={form.email} onChange={(e) => set('email', e.target.value)} error={errors.email} autoComplete="email" />
          <Input label="Mobile number" type="tel" required value={form.phone} onChange={(e) => set('phone', e.target.value)} error={errors.phone} placeholder="98765 43210" autoComplete="tel" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Gender"
            required
            value={form.gender}
            onChange={(e) => set('gender', e.target.value as Gender)}
            error={errors.gender}
            placeholder="Select"
            options={[
              { value: 'female', label: 'Female' },
              { value: 'male', label: 'Male' },
              { value: 'other', label: 'Other' },
            ]}
          />
          <Input label="Date of birth" type="date" required max={todayStr()} value={form.dob} onChange={(e) => set('dob', e.target.value)} error={errors.dob} />
        </div>
        <div>
          <Input label="Password" type="password" required value={form.password} onChange={(e) => set('password', e.target.value)} error={errors.password} autoComplete="new-password" />
          {form.password && (
            <div className="mt-2 flex items-center gap-3">
              <ProgressBar value={(strength.score / 4) * 100} tone={strength.score <= 1 ? 'danger' : strength.score === 2 ? 'warning' : 'success'} label="Password strength" />
              <span className="w-16 shrink-0 text-right text-xs font-medium text-slate-500">{strength.label}</span>
            </div>
          )}
        </div>
        <Input label="Confirm password" type="password" required value={form.confirm} onChange={(e) => set('confirm', e.target.value)} error={errors.confirm} autoComplete="new-password" />
        <label className="flex items-start gap-2 text-sm text-slate-600 dark:text-slate-300">
          <input type="checkbox" checked={form.terms} onChange={(e) => set('terms', e.target.checked)} className="mt-0.5 h-4 w-4 accent-brand-700" />
          <span>
            I agree that my health records are stored securely and shared only with my care team.
            {errors.terms && <span className="block text-xs font-medium text-pulse-600">{errors.terms}</span>}
          </span>
        </label>
        {serverError && (
          <p className="rounded-xl bg-pulse-50 px-3 py-2 text-sm font-medium text-pulse-700 dark:bg-pulse-500/10 dark:text-pulse-200" role="alert">
            {serverError}
          </p>
        )}
        <Button type="submit" size="lg" className="w-full" loading={busy}>
          Create account
        </Button>
      </form>
    </AuthShell>
  )
}
