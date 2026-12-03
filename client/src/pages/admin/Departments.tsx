import { useState } from 'react'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { DEPARTMENT_ICON_NAMES, DepartmentIcon } from '@/components/shared/DepartmentIcon'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input, Textarea } from '@/components/ui/Field'
import { ConfirmDialog, Modal } from '@/components/ui/Modal'
import { PageHeader } from '@/components/ui/PageHeader'
import { PageLoader } from '@/components/ui/Spinner'
import { Switch } from '@/components/ui/Switch'
import { useApi } from '@/hooks/useApi'
import { departmentService, doctorService } from '@/services/people.service'
import type { Department } from '@/types'
import { cn } from '@/utils/cn'
import { getErrorMessage } from '@/utils/errors'

function DepartmentForm({ dept, onClose, onSaved }: { dept: Department | null; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({ name: dept?.name ?? '', specialistTitle: dept?.specialistTitle ?? '', description: dept?.description ?? '', icon: dept?.icon ?? 'Stethoscope', isActive: dept?.isActive ?? true })
  const [busy, setBusy] = useState(false)
  const save = async () => {
    setBusy(true)
    try {
      if (dept) await departmentService.update(dept.id, form)
      else await departmentService.create(form)
      toast.success(dept ? 'Department updated' : 'Department added')
      onSaved()
      onClose()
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
      title={dept ? `Edit ${dept.name}` : 'Add a department'}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} loading={busy} disabled={!form.name || !form.specialistTitle}>
            Save
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Nephrology" />
          <Input label="Specialist title" required value={form.specialistTitle} onChange={(e) => setForm({ ...form, specialistTitle: e.target.value })} placeholder="e.g. Nephrologist" />
        </div>
        <Textarea label="Description for patients" rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        <div>
          <p className="field-label">Icon</p>
          <div className="flex flex-wrap gap-2">
            {DEPARTMENT_ICON_NAMES.map((name) => (
              <button key={name} type="button" onClick={() => setForm({ ...form, icon: name })} aria-label={name} aria-pressed={form.icon === name} className={cn('flex h-10 w-10 items-center justify-center rounded-xl border', form.icon === name ? 'border-brand-600 bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-200' : 'border-line text-slate-500 dark:border-night-600')}>
                <DepartmentIcon name={name} />
              </button>
            ))}
          </div>
        </div>
        <Switch checked={form.isActive} onChange={(v) => setForm({ ...form, isActive: v })} label="Visible to patients" description="Hidden departments do not appear on the booking page" />
      </div>
    </Modal>
  )
}

export default function Departments() {
  const { data, loading, reload } = useApi(() => departmentService.list(), [])
  const doctors = useApi(() => doctorService.list({ all: '1' }), [])
  const [editing, setEditing] = useState<Department | null | 'new'>(null)
  const [deleting, setDeleting] = useState<Department | null>(null)

  const remove = async () => {
    if (!deleting) return
    try {
      await departmentService.remove(deleting.id)
      toast.success('Department deleted')
      void reload(true)
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setDeleting(null)
    }
  }

  return (
    <div>
      <PageHeader title="Departments" description="Specialities patients can book. The AI symptom checker recommends these departments." actions={<Button icon={<Plus className="h-4 w-4" />} onClick={() => setEditing('new')}>Add department</Button>} />
      {loading && !data ? (
        <PageLoader />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {(data ?? []).map((d) => {
            const count = doctors.data?.filter((doc) => doc.departmentId === d.id).length ?? 0
            return (
              <Card key={d.id} className={cn('p-5', !d.isActive && 'opacity-60')}>
                <div className="flex items-start gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
                    <DepartmentIcon name={d.icon} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-slate-900 dark:text-white">{d.name}</p>
                    <p className="text-xs text-slate-500">
                      {d.specialistTitle}, {count} doctor{count === 1 ? '' : 's'}
                    </p>
                  </div>
                  {!d.isActive && <Badge>Hidden</Badge>}
                </div>
                <p className="mt-3 line-clamp-2 text-sm text-slate-600 dark:text-slate-300">{d.description}</p>
                <div className="mt-4 flex gap-2">
                  <Button variant="outline" size="sm" icon={<Pencil className="h-4 w-4" />} onClick={() => setEditing(d)}>
                    Edit
                  </Button>
                  <Button variant="ghost" size="sm" className="text-pulse-600" icon={<Trash2 className="h-4 w-4" />} onClick={() => setDeleting(d)}>
                    Delete
                  </Button>
                </div>
              </Card>
            )
          })}
        </div>
      )}
      {editing && <DepartmentForm dept={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={() => void reload(true)} />}
      <ConfirmDialog open={Boolean(deleting)} title={`Delete ${deleting?.name}?`} message="Departments that still have doctors cannot be deleted. Hide them instead." confirmLabel="Delete department" tone="danger" onClose={() => setDeleting(null)} onConfirm={() => void remove()} />
    </div>
  )
}
