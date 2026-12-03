import { useEffect, useState } from 'react'
import { Database, RotateCcw, Save } from 'lucide-react'
import toast from 'react-hot-toast'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { Input, Select, Textarea } from '@/components/ui/Field'
import { ConfirmDialog } from '@/components/ui/Modal'
import { PageHeader } from '@/components/ui/PageHeader'
import { PageLoader } from '@/components/ui/Spinner'
import { env } from '@/config/env'
import { useAuth } from '@/context/AuthContext'
import { useApi } from '@/hooks/useApi'
import { resetDb } from '@/mock/db'
import { settingsService, systemService } from '@/services/misc.service'
import type { ClinicSettings } from '@/types'
import { getErrorMessage } from '@/utils/errors'

export default function Settings() {
  const { data, loading, setData } = useApi(() => settingsService.get(), [])
  const { data: status } = useApi(() => (env.useMock ? Promise.resolve(null) : systemService.status().catch(() => null)), [])
  const { logout } = useAuth()
  const [form, setForm] = useState<ClinicSettings | null>(null)
  const [busy, setBusy] = useState(false)
  const [resetOpen, setResetOpen] = useState(false)

  useEffect(() => {
    if (data) setForm(data)
  }, [data])

  if (loading || !form) return <PageLoader />

  const save = async () => {
    setBusy(true)
    try {
      const s = await settingsService.update(form)
      setData(s)
      toast.success('Settings saved')
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <PageHeader title="Settings" description="Clinic details printed on prescriptions, invoices and reports." actions={<Button icon={<Save className="h-4 w-4" />} onClick={save} loading={busy}>Save settings</Button>} />
      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <Card>
          <CardHeader title="Clinic profile" />
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            <Input label="Clinic name" value={form.clinicName} onChange={(e) => setForm({ ...form, clinicName: e.target.value })} />
            <Input label="Tagline" value={form.tagline} onChange={(e) => setForm({ ...form, tagline: e.target.value })} />
            <Textarea label="Address" rows={2} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} wrapperClassName="sm:col-span-2" />
            <Input label="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            <Input label="Email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            <Input label="GSTIN" value={form.gstin} onChange={(e) => setForm({ ...form, gstin: e.target.value })} />
            <Input label="Tax on bills (%)" type="number" min={0} max={28} value={form.taxPercent} onChange={(e) => setForm({ ...form, taxPercent: Number(e.target.value) })} hint="Healthcare services in India are usually GST-exempt, so 0% is the default." />
            <Select
              label="Default slot length for new doctors"
              value={String(form.defaultSlotMinutes)}
              onChange={(e) => setForm({ ...form, defaultSlotMinutes: Number(e.target.value) })}
              options={[10, 15, 20, 30].map((m) => ({ value: String(m), label: `${m} minutes` }))}
            />
          </div>
        </Card>
        <div className="space-y-6">
          <Card>
            <CardHeader title="Integrations" />
            <ul className="space-y-3 p-5 text-sm">
              <li className="flex items-center justify-between gap-3">
                <span>API</span>
                <Badge tone={env.useMock ? 'warning' : 'success'}>{env.useMock ? 'Mock (browser)' : env.apiUrl}</Badge>
              </li>
              {!env.useMock && (
                <li className="flex items-center justify-between gap-3">
                  <span>Database</span>
                  <Badge tone={status?.database.ok ? 'success' : 'danger'}>{status ? `MongoDB (${status.database.name}), ${status.database.collections} collections` : 'Checking...'}</Badge>
                </li>
              )}
              <li className="flex items-center justify-between gap-3">
                <span>Google sign-in</span>
                <Badge tone={(env.useMock ? env.googleClientId : status?.googleOAuth && env.googleClientId) ? 'success' : 'neutral'}>
                  {env.googleClientId && (env.useMock || status?.googleOAuth) ? 'Google OAuth on' : 'Demo button'}
                </Badge>
              </li>
              <li className="flex items-center justify-between gap-3">
                <span>File storage</span>
                <Badge tone={env.useMock || status?.storage === 'local' ? 'neutral' : 'success'}>
                  {env.useMock ? 'Browser (IndexedDB)' : status?.storage === 'cloudinary' ? 'Cloudinary' : 'Server disk (set Cloudinary keys)'}
                </Badge>
              </li>
              <li className="flex items-center justify-between gap-3">
                <span>Real-time</span>
                <Badge tone="success">{env.useMock ? 'BroadcastChannel' : 'Socket.IO'}</Badge>
              </li>
              {!env.useMock && (
                <li className="flex items-start justify-between gap-3">
                  <span className="shrink-0">AI service</span>
                  <span className="text-right">
                    <Badge tone={status?.ai.ok ? 'success' : 'warning'}>{status?.ai.ok ? 'FastAPI online' : 'Offline: built-in fallback'}</Badge>
                    {status?.ai.ok && (
                      <span className="mt-1 block text-xs text-slate-500">
                        {status.ai.ocrEngine?.split(' (')[0]}
                        {status.ai.accuracy ? `, symptom model ${Math.round(status.ai.accuracy * 100)}% accurate` : ''}
                      </span>
                    )}
                  </span>
                </li>
              )}
              {!env.useMock && (
                <li className="flex items-center justify-between gap-3">
                  <span>Password reset emails</span>
                  <Badge tone={status?.email ? 'success' : 'neutral'}>{status?.email ? 'SMTP on' : 'Demo link'}</Badge>
                </li>
              )}
            </ul>
          </Card>
          {(env.useMock || status?.demoReset) && (
            <Card>
              <CardHeader title="Demo data" icon={<Database className="h-5 w-5" />} />
              <div className="space-y-3 p-5 text-sm text-slate-600 dark:text-slate-300">
                <p>
                  {env.useMock ? 'All data lives in this browser.' : 'This replaces everything in the MongoDB database.'} Reset it before a demo to get a fresh clinic day
                  with a waiting queue, pending lab tests and unpaid bills.
                </p>
                <Button variant="danger" icon={<RotateCcw className="h-4 w-4" />} onClick={() => setResetOpen(true)}>
                  Reset demo data
                </Button>
              </div>
            </Card>
          )}
        </div>
      </div>
      <ConfirmDialog
        open={resetOpen}
        title="Reset all demo data?"
        message={
          env.useMock
            ? 'Every change made in this browser will be replaced with fresh demo data, and you will be signed out.'
            : 'All records in the database (patients, appointments, bills, users you added) will be replaced with fresh demo data, and you will be signed out.'
        }
        confirmLabel="Reset and sign out"
        tone="danger"
        onClose={() => setResetOpen(false)}
        onConfirm={async () => {
          if (env.useMock) resetDb()
          else {
            try {
              await systemService.resetDemo()
            } catch (err) {
              toast.error(getErrorMessage(err))
              return
            }
          }
          setResetOpen(false)
          await logout()
          toast.success('Demo data reset. Sign in again.')
          window.location.href = '/login'
        }}
      />
    </div>
  )
}
