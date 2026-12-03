import { useState } from 'react'
import { KeyRound, Pencil, Plus, Power, Trash2, Users as UsersIcon } from 'lucide-react'
import toast from 'react-hot-toast'
import { Avatar } from '@/components/ui/Avatar'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable } from '@/components/ui/DataTable'
import { ErrorState } from '@/components/ui/EmptyState'
import { Input, Select } from '@/components/ui/Field'
import { ConfirmDialog, Modal } from '@/components/ui/Modal'
import { PageHeader } from '@/components/ui/PageHeader'
import { SearchInput } from '@/components/ui/SearchInput'
import { Tabs } from '@/components/ui/Tabs'
import { ROLE_LABELS } from '@/config/constants'
import { useAuth } from '@/context/AuthContext'
import { useApi } from '@/hooks/useApi'
import { useDebounce } from '@/hooks/useDebounce'
import { departmentService, userService } from '@/services/people.service'
import type { Role, User } from '@/types'
import { getErrorMessage } from '@/utils/errors'
import { formatDate, timeAgo } from '@/utils/format'

function UserForm({ user, onClose, onSaved }: { user: User | null; onClose: () => void; onSaved: () => void }) {
  const departments = useApi(() => departmentService.list(), [])
  const [form, setForm] = useState({ name: user?.name ?? '', email: user?.email ?? '', phone: user?.phone ?? '', role: (user?.role ?? 'receptionist') as Role, password: '' })
  const [doc, setDoc] = useState({ departmentId: '', specialization: '', qualification: 'MBBS', fee: '500', experienceYears: '5', room: '' })
  const [busy, setBusy] = useState(false)
  const [created, setCreated] = useState<string | null>(null)

  const save = async () => {
    setBusy(true)
    try {
      if (user) {
        await userService.update(user.id, { name: form.name, email: form.email, phone: form.phone })
        toast.success('User updated')
        onSaved()
        onClose()
      } else {
        const res = await userService.create({
          ...form,
          password: form.password || undefined,
          doctor: form.role === 'doctor' ? { departmentId: doc.departmentId, specialization: doc.specialization, qualification: doc.qualification, fee: Number(doc.fee), experienceYears: Number(doc.experienceYears), room: doc.room } : undefined,
        })
        toast.success(`${res.user.name} added`)
        onSaved()
        if (res.tempPassword) setCreated(res.tempPassword)
        else onClose()
      }
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  if (created) {
    return (
      <Modal open onClose={onClose} title="User created" size="sm" footer={<Button onClick={onClose}>Done</Button>}>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Share the temporary password <strong className="num">{created}</strong> with {form.name}. They should change it after their first login.
        </p>
      </Modal>
    )
  }

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={user ? `Edit ${user.name}` : 'Add a user'}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} loading={busy} disabled={!form.name || !form.email || (form.role === 'doctor' && !user && !doc.departmentId)}>
            {user ? 'Save changes' : 'Create user'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Full name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <Input label="Email" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <Input label="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          <Select
            label="Role"
            value={form.role}
            disabled={Boolean(user)}
            onChange={(e) => setForm({ ...form, role: e.target.value as Role })}
            options={(['doctor', 'receptionist', 'lab', 'admin', 'patient'] as Role[]).map((r) => ({ value: r, label: ROLE_LABELS[r] }))}
          />
        </div>
        {!user && <Input label="Password (optional)" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} hint="Leave empty to create a temporary password (Welcome@123)." />}
        {!user && form.role === 'doctor' && (
          <fieldset className="grid gap-4 rounded-xl border border-line p-4 sm:grid-cols-3 dark:border-night-600">
            <legend className="px-1 text-sm font-semibold">Doctor profile</legend>
            <Select label="Department" required value={doc.departmentId} onChange={(e) => setDoc({ ...doc, departmentId: e.target.value })} placeholder="Choose" options={(departments.data ?? []).map((d) => ({ value: d.id, label: d.name }))} />
            <Input label="Specialisation" value={doc.specialization} onChange={(e) => setDoc({ ...doc, specialization: e.target.value })} placeholder="e.g. Cardiologist" />
            <Input label="Qualification" value={doc.qualification} onChange={(e) => setDoc({ ...doc, qualification: e.target.value })} />
            <Input label="Fee (₹)" type="number" value={doc.fee} onChange={(e) => setDoc({ ...doc, fee: e.target.value })} />
            <Input label="Experience (years)" type="number" value={doc.experienceYears} onChange={(e) => setDoc({ ...doc, experienceYears: e.target.value })} />
            <Input label="Room" value={doc.room} onChange={(e) => setDoc({ ...doc, room: e.target.value })} />
          </fieldset>
        )}
      </div>
    </Modal>
  )
}

export default function Users() {
  const { user: me } = useAuth()
  const [role, setRole] = useState('all')
  const [q, setQ] = useState('')
  const debounced = useDebounce(q)
  const { data, loading, error, reload } = useApi(() => userService.list({ role: role === 'all' ? undefined : role, q: debounced || undefined }), [role, debounced])
  const [editing, setEditing] = useState<User | null | 'new'>(null)
  const [deleting, setDeleting] = useState<User | null>(null)

  const toggleActive = async (u: User) => {
    try {
      await userService.setActive(u.id, !u.isActive)
      toast.success(u.isActive ? `${u.name} deactivated` : `${u.name} activated`)
      void reload(true)
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const resetPassword = async (u: User) => {
    try {
      const res = await userService.resetPassword(u.id)
      toast.success(`Temporary password for ${u.name}: ${res.tempPassword}`, { duration: 8000 })
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const remove = async () => {
    if (!deleting) return
    try {
      await userService.remove(deleting.id)
      toast.success('User deleted')
      void reload(true)
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setDeleting(null)
    }
  }

  return (
    <div>
      <PageHeader title="Users" description="Everyone who can sign in, by role. Deactivate an account to block sign-in without losing records." actions={<Button icon={<Plus className="h-4 w-4" />} onClick={() => setEditing('new')}>Add user</Button>} />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Tabs
          value={role}
          onChange={setRole}
          tabs={[{ id: 'all', label: 'All' }, ...(['doctor', 'receptionist', 'lab', 'admin', 'patient'] as Role[]).map((r) => ({ id: r, label: ROLE_LABELS[r] }))]}
        />
        <SearchInput className="ml-auto w-full max-w-xs" value={q} onChange={setQ} placeholder="Search name, email or phone" />
      </div>
      {error && <ErrorState message={error} onRetry={() => void reload()} />}
      <Card>
        <DataTable<User>
          data={data}
          loading={loading}
          rowKey={(u) => u.id}
          pageSize={12}
          empty={{ title: 'No users found', icon: <UsersIcon className="h-6 w-6" /> }}
          columns={[
            {
              key: 'name',
              header: 'User',
              sortValue: (u) => u.name,
              render: (u) => (
                <div className="flex items-center gap-3">
                  <Avatar name={u.name} src={u.avatar} />
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">{u.name}</p>
                    <p className="text-xs text-slate-500">{u.email}</p>
                  </div>
                </div>
              ),
            },
            { key: 'role', header: 'Role', sortValue: (u) => u.role, render: (u) => <Badge tone={u.role === 'admin' ? 'violet' : u.role === 'doctor' ? 'brand' : u.role === 'patient' ? 'neutral' : 'info'}>{ROLE_LABELS[u.role]}</Badge> },
            { key: 'login', header: 'Sign-in', hideOnMobile: true, render: (u) => <span className="text-xs text-slate-500">{u.provider === 'google' ? 'Google' : 'Email'}{u.lastLoginAt ? `, ${timeAgo(u.lastLoginAt)}` : ''}</span> },
            { key: 'created', header: 'Joined', hideOnMobile: true, sortValue: (u) => u.createdAt, render: (u) => formatDate(u.createdAt) },
            { key: 'status', header: 'Status', render: (u) => (u.isActive ? <Badge tone="success" dot>Active</Badge> : <Badge dot>Inactive</Badge>) },
            {
              key: 'actions',
              header: '',
              className: 'text-right',
              render: (u) => (
                <div className="flex justify-end gap-0.5">
                  <Button variant="ghost" size="icon" aria-label="Edit" title="Edit" onClick={() => setEditing(u)}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon" aria-label="Reset password" title="Reset password" onClick={() => void resetPassword(u)}>
                    <KeyRound className="h-4 w-4" />
                  </Button>
                  {u.id !== me?.id && (
                    <>
                      <Button variant="ghost" size="icon" aria-label={u.isActive ? 'Deactivate' : 'Activate'} title={u.isActive ? 'Deactivate' : 'Activate'} onClick={() => void toggleActive(u)} className={u.isActive ? '' : 'text-emerald-600'}>
                        <Power className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" aria-label="Delete" title="Delete" className="text-pulse-600" onClick={() => setDeleting(u)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </>
                  )}
                </div>
              ),
            },
          ]}
        />
      </Card>
      {editing && <UserForm user={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={() => void reload(true)} />}
      <ConfirmDialog
        open={Boolean(deleting)}
        title={`Delete ${deleting?.name}?`}
        message="Users with medical records cannot be deleted; deactivate them instead. This cannot be undone."
        confirmLabel="Delete user"
        tone="danger"
        onClose={() => setDeleting(null)}
        onConfirm={() => void remove()}
      />
    </div>
  )
}
