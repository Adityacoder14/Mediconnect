import { useState, type FormEvent } from 'react'
import { Camera, KeyRound, Monitor, Moon, Sun } from 'lucide-react'
import toast from 'react-hot-toast'
import { Avatar } from '@/components/ui/Avatar'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { Input, Select, Textarea } from '@/components/ui/Field'
import { PageHeader } from '@/components/ui/PageHeader'
import { TagInput } from '@/components/ui/TagInput'
import { BLOOD_GROUPS, ROLE_LABELS } from '@/config/constants'
import { useAuth } from '@/context/AuthContext'
import { useTheme, type ThemeChoice } from '@/context/ThemeContext'
import { authService } from '@/services/auth.service'
import type { Gender } from '@/types'
import { cn } from '@/utils/cn'
import { getErrorMessage } from '@/utils/errors'
import { formatDate, todayStr } from '@/utils/format'
import { env } from '@/config/env'
import { uploadService } from '@/services/misc.service'

/** Shrinks a photo to 256px and returns it as a data URL */
function resizeImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const size = 256
      const canvas = document.createElement('canvas')
      canvas.width = size
      canvas.height = size
      const ctx = canvas.getContext('2d')!
      const s = Math.min(img.width, img.height)
      ctx.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size)
      resolve(canvas.toDataURL('image/jpeg', 0.85))
    }
    img.onerror = () => reject(new Error('Could not read that image.'))
    img.src = URL.createObjectURL(file)
  })
}

export default function Profile() {
  const { user, patient, doctor, setMe } = useAuth()
  const { theme, setTheme } = useTheme()
  const [name, setName] = useState(user?.name ?? '')
  const [phone, setPhone] = useState(user?.phone ?? '')
  const [gender, setGender] = useState<Gender>(patient?.gender ?? 'other')
  const [dob, setDob] = useState(patient?.dob ?? '')
  const [bloodGroup, setBloodGroup] = useState(patient?.bloodGroup ?? '')
  const [heightCm, setHeightCm] = useState(patient?.heightCm ? String(patient.heightCm) : '')
  const [address, setAddress] = useState(patient?.address ?? '')
  const [contact, setContact] = useState(patient?.emergencyContact ?? { name: '', phone: '', relation: '' })
  const [allergies, setAllergies] = useState<string[]>(patient?.allergies ?? [])
  const [conditions, setConditions] = useState<string[]>(patient?.chronicConditions ?? [])
  const [bio, setBio] = useState(doctor?.bio ?? '')
  const [languages, setLanguages] = useState<string[]>(doctor?.languages ?? [])
  const [saving, setSaving] = useState(false)
  const [pw, setPw] = useState({ current: '', next: '', confirm: '' })
  const [pwBusy, setPwBusy] = useState(false)

  if (!user) return null

  const save = async (e: FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      const me = await authService.updateMe({
        name,
        phone,
        patient: user.role === 'patient' ? { gender, dob, bloodGroup, heightCm: heightCm ? Number(heightCm) : undefined, address, emergencyContact: contact, allergies, chronicConditions: conditions } : undefined,
        doctor: user.role === 'doctor' ? { bio, languages } : undefined,
      })
      setMe(me)
      toast.success('Profile saved')
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const changePhoto = async (file?: File) => {
    if (!file) return
    try {
      const small = await resizeImage(file)
      let avatar = small
      if (!env.useMock) {
        // Real backend: upload the small photo (Cloudinary) and store only its URL
        const blob = await (await fetch(small)).blob()
        avatar = (await uploadService.upload(new File([blob], 'avatar.jpg', { type: blob.type || 'image/jpeg' }))).url
      }
      setMe(await authService.updateMe({ avatar }))
      toast.success('Photo updated')
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const changePassword = async (e: FormEvent) => {
    e.preventDefault()
    if (pw.next !== pw.confirm) {
      toast.error('New passwords do not match.')
      return
    }
    setPwBusy(true)
    try {
      await authService.changePassword(pw.current, pw.next)
      setPw({ current: '', next: '', confirm: '' })
      toast.success('Password changed')
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setPwBusy(false)
    }
  }

  const themes: { id: ThemeChoice; label: string; icon: typeof Sun }[] = [
    { id: 'light', label: 'Light', icon: Sun },
    { id: 'dark', label: 'Dark', icon: Moon },
    { id: 'system', label: 'Match device', icon: Monitor },
  ]

  return (
    <div>
      <PageHeader title="My profile" description="Keep your details up to date so the clinic can reach you." />
      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <div className="space-y-6">
          <Card className="p-6 text-center">
            <div className="relative mx-auto w-fit">
              <Avatar name={user.name} src={user.avatar} size="xl" />
              <label className="absolute right-0 bottom-0 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-brand-700 text-white ring-4 ring-white hover:bg-brand-800 dark:ring-night-800" title="Change photo">
                <Camera className="h-4 w-4" />
                <input type="file" accept="image/*" className="hidden" onChange={(e) => void changePhoto(e.target.files?.[0])} aria-label="Change photo" />
              </label>
            </div>
            <p className="mt-4 text-lg font-bold text-slate-900 dark:text-white">{user.name}</p>
            <p className="text-sm text-slate-500">{user.email}</p>
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              <Badge tone="brand">{ROLE_LABELS[user.role]}</Badge>
              {patient && <Badge>{patient.code}</Badge>}
              {user.provider === 'google' && <Badge tone="info">Google account</Badge>}
            </div>
            <p className="mt-4 text-xs text-slate-500">Member since {formatDate(user.createdAt)}</p>
          </Card>

          <Card className="p-5">
            <p className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">Appearance</p>
            <div className="grid grid-cols-3 gap-2">
              {themes.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTheme(t.id)}
                  aria-pressed={theme === t.id}
                  className={cn('flex flex-col items-center gap-1.5 rounded-xl border px-2 py-3 text-xs font-medium', theme === t.id ? 'border-brand-500 bg-brand-50 text-brand-800 dark:bg-brand-500/15 dark:text-brand-100' : 'border-line text-slate-600 hover:bg-slate-50 dark:border-night-600 dark:text-slate-300 dark:hover:bg-night-700')}
                >
                  <t.icon className="h-4 w-4" /> {t.label}
                </button>
              ))}
            </div>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Personal details" />
            <form onSubmit={save} className="space-y-4 p-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <Input label="Full name" value={name} onChange={(e) => setName(e.target.value)} required />
                <Input label="Mobile number" value={phone} onChange={(e) => setPhone(e.target.value)} />
              </div>
              {user.role === 'patient' && (
                <>
                  <div className="grid gap-4 sm:grid-cols-4">
                    <Select label="Gender" value={gender} onChange={(e) => setGender(e.target.value as Gender)} options={[{ value: 'female', label: 'Female' }, { value: 'male', label: 'Male' }, { value: 'other', label: 'Other' }]} />
                    <Input label="Date of birth" type="date" max={todayStr()} value={dob} onChange={(e) => setDob(e.target.value)} />
                    <Select label="Blood group" value={bloodGroup} onChange={(e) => setBloodGroup(e.target.value)} placeholder="Not known" options={BLOOD_GROUPS.map((b) => ({ value: b, label: b }))} />
                    <Input label="Height (cm)" type="number" value={heightCm} onChange={(e) => setHeightCm(e.target.value)} />
                  </div>
                  <Textarea label="Address" rows={2} value={address} onChange={(e) => setAddress(e.target.value)} />
                  <div className="grid gap-4 sm:grid-cols-2">
                    <TagInput label="Allergies" tone="danger" value={allergies} onChange={setAllergies} suggestions={['Penicillin', 'Sulfa drugs', 'Aspirin', 'Ibuprofen', 'Peanuts', 'Dust', 'Latex']} />
                    <TagInput label="Long-term conditions" value={conditions} onChange={setConditions} suggestions={['Hypertension', 'Type 2 diabetes', 'Asthma', 'Hypothyroidism', 'Arthritis']} />
                  </div>
                  <fieldset className="rounded-xl border border-line p-4 dark:border-night-600">
                    <legend className="px-1 text-sm font-semibold text-slate-700 dark:text-slate-200">Emergency contact</legend>
                    <div className="grid gap-4 sm:grid-cols-3">
                      <Input label="Name" value={contact.name} onChange={(e) => setContact({ ...contact, name: e.target.value })} />
                      <Input label="Phone" value={contact.phone} onChange={(e) => setContact({ ...contact, phone: e.target.value })} />
                      <Input label="Relation" value={contact.relation} onChange={(e) => setContact({ ...contact, relation: e.target.value })} />
                    </div>
                  </fieldset>
                </>
              )}
              {user.role === 'doctor' && doctor && (
                <>
                  <dl className="grid gap-3 rounded-xl bg-paper p-4 text-sm sm:grid-cols-3 dark:bg-night-900">
                    <div>
                      <dt className="text-xs text-slate-500">Department</dt>
                      <dd className="font-semibold">{doctor.department?.name}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Qualification</dt>
                      <dd className="font-semibold">{doctor.qualification}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Registration number</dt>
                      <dd className="font-semibold">{doctor.registrationNo}</dd>
                    </div>
                  </dl>
                  <Textarea label="About you (shown to patients)" rows={3} value={bio} onChange={(e) => setBio(e.target.value)} />
                  <TagInput label="Languages you speak" value={languages} onChange={setLanguages} suggestions={['English', 'Hindi', 'Marathi', 'Tamil', 'Telugu', 'Kannada', 'Bengali', 'Gujarati']} />
                </>
              )}
              <div className="flex justify-end">
                <Button type="submit" loading={saving}>
                  Save changes
                </Button>
              </div>
            </form>
          </Card>

          <Card>
            <CardHeader title="Password" icon={<KeyRound className="h-5 w-5" />} description={user.provider === 'google' ? 'You sign in with Google. You can also set a password here.' : undefined} />
            <form onSubmit={changePassword} className="grid gap-4 p-5 sm:grid-cols-3">
              <Input label="Current password" type="password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} autoComplete="current-password" />
              <Input label="New password" type="password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} autoComplete="new-password" />
              <Input label="Confirm new password" type="password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} autoComplete="new-password" />
              <div className="flex justify-end sm:col-span-3">
                <Button type="submit" variant="outline" loading={pwBusy} disabled={!pw.next}>
                  Change password
                </Button>
              </div>
            </form>
          </Card>
        </div>
      </div>
    </div>
  )
}
