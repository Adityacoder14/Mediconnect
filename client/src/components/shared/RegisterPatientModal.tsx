import { useState, type FormEvent } from 'react'
import { CheckCircle2, Copy } from 'lucide-react'
import toast from 'react-hot-toast'
import { Button } from '@/components/ui/Button'
import { Input, Select, Textarea } from '@/components/ui/Field'
import { Modal } from '@/components/ui/Modal'
import { TagInput } from '@/components/ui/TagInput'
import { BLOOD_GROUPS } from '@/config/constants'
import { patientService } from '@/services/people.service'
import type { Gender, Patient } from '@/types'
import { getErrorMessage } from '@/utils/errors'
import { todayStr } from '@/utils/format'

/** Reception registers a walk-in patient. An account with a temporary password is created. */
export function RegisterPatientModal({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (p: Patient) => void }) {
  const [form, setForm] = useState({ name: '', phone: '', email: '', gender: '' as Gender | '', dob: '', bloodGroup: '', address: '', contactName: '', contactPhone: '', contactRelation: '' })
  const [allergies, setAllergies] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [created, setCreated] = useState<{ patient: Patient; tempPassword: string } | null>(null)

  const set = (key: keyof typeof form, value: string) => setForm((f) => ({ ...f, [key]: value }))

  const close = () => {
    setForm({ name: '', phone: '', email: '', gender: '', dob: '', bloodGroup: '', address: '', contactName: '', contactPhone: '', contactRelation: '' })
    setAllergies([])
    setCreated(null)
    setError('')
    onClose()
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    if (!/^[6-9]\d{9}$/.test(form.phone.replace(/\D/g, '').slice(-10))) {
      setError('Enter a valid 10-digit mobile number.')
      return
    }
    setBusy(true)
    try {
      const res = await patientService.create({
        name: form.name,
        phone: form.phone,
        email: form.email || undefined,
        gender: (form.gender || 'other') as Gender,
        dob: form.dob,
        bloodGroup: form.bloodGroup,
        address: form.address,
        allergies,
        emergencyContact: { name: form.contactName, phone: form.contactPhone, relation: form.contactRelation },
      })
      setCreated(res)
      onCreated(res.patient)
      toast.success(`${res.patient.user?.name} registered as ${res.patient.code}`)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal open={open} onClose={close} size="lg" title={created ? 'Patient registered' : 'Register a new patient'} description={created ? undefined : 'Creates the patient record and a login for the patient portal.'}>
      {created ? (
        <div className="space-y-4 text-sm">
          <p className="flex items-center gap-2 font-semibold text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="h-5 w-5" /> {created.patient.user?.name} is registered with ID {created.patient.code}.
          </p>
          <div className="rounded-xl bg-paper p-4 dark:bg-night-900">
            <p className="text-xs text-slate-500">Share these portal details with the patient</p>
            <p className="mt-1">
              Login: <strong>{created.patient.user?.email}</strong>
            </p>
            <p>
              Temporary password: <strong className="num">{created.tempPassword}</strong>
              <button type="button" onClick={() => void navigator.clipboard?.writeText(created.tempPassword).then(() => toast.success('Copied'))} className="ml-2 inline-flex items-center gap-1 text-xs font-semibold text-brand-700 dark:text-brand-300">
                <Copy className="h-3 w-3" /> Copy
              </button>
            </p>
          </div>
          <div className="flex justify-end">
            <Button onClick={close}>Done</Button>
          </div>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Full name" required value={form.name} onChange={(e) => set('name', e.target.value)} />
            <Input label="Mobile number" required value={form.phone} onChange={(e) => set('phone', e.target.value)} placeholder="98765 43210" />
          </div>
          <div className="grid gap-4 sm:grid-cols-4">
            <Select label="Gender" required value={form.gender} onChange={(e) => set('gender', e.target.value)} placeholder="Select" options={[{ value: 'female', label: 'Female' }, { value: 'male', label: 'Male' }, { value: 'other', label: 'Other' }]} />
            <Input label="Date of birth" type="date" max={todayStr()} value={form.dob} onChange={(e) => set('dob', e.target.value)} />
            <Select label="Blood group" value={form.bloodGroup} onChange={(e) => set('bloodGroup', e.target.value)} placeholder="Unknown" options={BLOOD_GROUPS.map((b) => ({ value: b, label: b }))} />
            <Input label="Email (optional)" type="email" value={form.email} onChange={(e) => set('email', e.target.value)} />
          </div>
          <Textarea label="Address" rows={2} value={form.address} onChange={(e) => set('address', e.target.value)} />
          <TagInput label="Known allergies" tone="danger" value={allergies} onChange={setAllergies} suggestions={['Penicillin', 'Sulfa drugs', 'Aspirin', 'Ibuprofen', 'Peanuts']} />
          <div className="grid gap-4 sm:grid-cols-3">
            <Input label="Emergency contact" value={form.contactName} onChange={(e) => set('contactName', e.target.value)} />
            <Input label="Contact phone" value={form.contactPhone} onChange={(e) => set('contactPhone', e.target.value)} />
            <Input label="Relation" value={form.contactRelation} onChange={(e) => set('contactRelation', e.target.value)} />
          </div>
          {error && <p className="rounded-xl bg-pulse-50 px-3 py-2 text-sm font-medium text-pulse-700 dark:bg-pulse-500/10 dark:text-pulse-200">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={close}>
              Cancel
            </Button>
            <Button type="submit" loading={busy}>
              Register patient
            </Button>
          </div>
        </form>
      )}
    </Modal>
  )
}
