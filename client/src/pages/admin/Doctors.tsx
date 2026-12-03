import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Pencil, Plus, Video } from 'lucide-react'
import toast from 'react-hot-toast'
import { RatingStars } from '@/components/shared/RatingStars'
import { Avatar } from '@/components/ui/Avatar'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input, Select, Textarea } from '@/components/ui/Field'
import { Modal } from '@/components/ui/Modal'
import { PageHeader } from '@/components/ui/PageHeader'
import { SearchInput } from '@/components/ui/SearchInput'
import { PageLoader } from '@/components/ui/Spinner'
import { Switch } from '@/components/ui/Switch'
import { WEEKDAYS } from '@/config/constants'
import { useApi } from '@/hooks/useApi'
import { departmentService, doctorService } from '@/services/people.service'
import type { Doctor } from '@/types'
import { getErrorMessage } from '@/utils/errors'
import { formatCurrency } from '@/utils/format'

function DoctorEditor({ doctor, onClose, onSaved }: { doctor: Doctor; onClose: () => void; onSaved: (d: Doctor) => void }) {
  const departments = useApi(() => departmentService.list(), [])
  const [form, setForm] = useState({
    departmentId: doctor.departmentId,
    specialization: doctor.specialization,
    qualification: doctor.qualification,
    registrationNo: doctor.registrationNo,
    experienceYears: String(doctor.experienceYears),
    fee: String(doctor.fee),
    room: doctor.room,
    bio: doctor.bio,
    videoConsult: doctor.videoConsult,
  })
  const [busy, setBusy] = useState(false)
  const save = async () => {
    setBusy(true)
    try {
      const d = await doctorService.update(doctor.id, { ...form, experienceYears: Number(form.experienceYears), fee: Number(form.fee) })
      toast.success('Doctor profile saved')
      onSaved(d)
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={`Edit ${doctor.user?.name}`}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} loading={busy}>
            Save profile
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Select label="Department" value={form.departmentId} onChange={(e) => setForm({ ...form, departmentId: e.target.value })} options={(departments.data ?? []).map((d) => ({ value: d.id, label: d.name }))} />
        <Input label="Specialisation" value={form.specialization} onChange={(e) => setForm({ ...form, specialization: e.target.value })} />
        <Input label="Qualification" value={form.qualification} onChange={(e) => setForm({ ...form, qualification: e.target.value })} />
        <Input label="Registration number" value={form.registrationNo} onChange={(e) => setForm({ ...form, registrationNo: e.target.value })} />
        <Input label="Experience (years)" type="number" value={form.experienceYears} onChange={(e) => setForm({ ...form, experienceYears: e.target.value })} />
        <Input label="Consultation fee (₹)" type="number" value={form.fee} onChange={(e) => setForm({ ...form, fee: e.target.value })} />
        <Input label="Room" value={form.room} onChange={(e) => setForm({ ...form, room: e.target.value })} />
        <div className="flex items-end pb-2">
          <Switch checked={form.videoConsult} onChange={(v) => setForm({ ...form, videoConsult: v })} label="Video consultations" />
        </div>
        <Textarea label="Bio" rows={3} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} wrapperClassName="sm:col-span-2" />
      </div>
    </Modal>
  )
}

export default function Doctors() {
  const { data, loading, setData } = useApi(() => doctorService.list({ all: '1' }), [])
  const [q, setQ] = useState('')
  const [editing, setEditing] = useState<Doctor | null>(null)
  const list = (data ?? []).filter((d) => !q || d.user?.name.toLowerCase().includes(q.toLowerCase()) || d.specialization.toLowerCase().includes(q.toLowerCase()) || d.department?.name.toLowerCase().includes(q.toLowerCase()))

  return (
    <div>
      <PageHeader
        title="Doctors"
        description="Profiles, fees and weekly hours of every doctor. Add a new doctor from Users."
        actions={
          <Link to="/admin/users">
            <Button icon={<Plus className="h-4 w-4" />}>Add doctor</Button>
          </Link>
        }
      />
      <SearchInput className="mb-4 max-w-sm" value={q} onChange={setQ} placeholder="Search doctor, speciality or department" />
      {loading && !data ? (
        <PageLoader />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {list.map((d) => {
            const days = d.availability.filter((a) => a.enabled).map((a) => WEEKDAYS[a.day].slice(0, 3))
            return (
              <Card key={d.id} className="flex flex-col p-5">
                <div className="flex items-start gap-3">
                  <Avatar name={d.user?.name ?? ''} src={d.user?.avatar} size="md" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-slate-900 dark:text-white">{d.user?.name}</p>
                    <p className="text-sm text-brand-700 dark:text-brand-300">{d.specialization}</p>
                    <p className="truncate text-xs text-slate-500">{d.department?.name}</p>
                  </div>
                  {!d.user?.isActive && <Badge>Inactive</Badge>}
                </div>
                <dl className="mt-4 grid grid-cols-3 gap-2 text-center text-sm">
                  <div className="rounded-lg bg-paper py-2 dark:bg-night-900">
                    <dt className="text-[11px] text-slate-500">Fee</dt>
                    <dd className="num font-semibold">{formatCurrency(d.fee)}</dd>
                  </div>
                  <div className="rounded-lg bg-paper py-2 dark:bg-night-900">
                    <dt className="text-[11px] text-slate-500">Experience</dt>
                    <dd className="num font-semibold">{d.experienceYears} yrs</dd>
                  </div>
                  <div className="rounded-lg bg-paper py-2 dark:bg-night-900">
                    <dt className="text-[11px] text-slate-500">Room</dt>
                    <dd className="num font-semibold">{d.room || '-'}</dd>
                  </div>
                </dl>
                <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
                  <RatingStars value={d.rating} showValue count={d.ratingCount} />
                  {d.videoConsult && (
                    <span className="inline-flex items-center gap-1 text-brand-700 dark:text-brand-300">
                      <Video className="h-3.5 w-3.5" /> Video
                    </span>
                  )}
                </div>
                <p className="mt-2 text-xs text-slate-500">Works {days.join(', ') || 'no days set'}, {d.slotMinutes}-minute slots</p>
                <Button variant="outline" size="sm" className="mt-4" icon={<Pencil className="h-4 w-4" />} onClick={() => setEditing(d)}>
                  Edit profile
                </Button>
              </Card>
            )
          })}
        </div>
      )}
      {editing && (
        <DoctorEditor
          doctor={editing}
          onClose={() => setEditing(null)}
          onSaved={(d) => {
            setData((l) => l?.map((x) => (x.id === d.id ? d : x)) ?? null)
            setEditing(null)
          }}
        />
      )}
    </div>
  )
}
