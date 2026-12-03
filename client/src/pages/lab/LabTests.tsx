import { useState } from 'react'
import { Pencil, Plus, TestTubes, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable } from '@/components/ui/DataTable'
import { Input } from '@/components/ui/Field'
import { Modal } from '@/components/ui/Modal'
import { PageHeader } from '@/components/ui/PageHeader'
import { SearchInput } from '@/components/ui/SearchInput'
import { Switch } from '@/components/ui/Switch'
import { useApi } from '@/hooks/useApi'
import { labService } from '@/services/lab.service'
import type { LabParameter, LabTest } from '@/types'
import { getErrorMessage } from '@/utils/errors'
import { formatCurrency } from '@/utils/format'
import { refRangeText } from '@/utils/lab'

interface ParamDraft {
  name: string
  unit: string
  refLow: string
  refHigh: string
  refText: string
}

const toDraft = (p: LabParameter): ParamDraft => ({ name: p.name, unit: p.unit, refLow: p.refLow?.toString() ?? '', refHigh: p.refHigh?.toString() ?? '', refText: p.refText ?? '' })
const fromDraft = (d: ParamDraft): LabParameter => ({
  name: d.name.trim(),
  unit: d.unit.trim(),
  refLow: d.refLow !== '' ? Number(d.refLow) : undefined,
  refHigh: d.refHigh !== '' ? Number(d.refHigh) : undefined,
  refText: d.refText.trim() || undefined,
})

function TestEditor({ test, onClose, onSaved }: { test: LabTest | null; onClose: () => void; onSaved: (t: LabTest) => void }) {
  const [form, setForm] = useState({ code: test?.code ?? '', name: test?.name ?? '', category: test?.category ?? '', price: String(test?.price ?? ''), sampleType: test?.sampleType ?? 'Blood (serum)', turnaroundHours: String(test?.turnaroundHours ?? 24), isActive: test?.isActive ?? true })
  const [params, setParams] = useState<ParamDraft[]>(test?.parameters.map(toDraft) ?? [{ name: '', unit: '', refLow: '', refHigh: '', refText: '' }])
  const [busy, setBusy] = useState(false)

  const save = async () => {
    setBusy(true)
    try {
      const payload = { ...form, price: Number(form.price), turnaroundHours: Number(form.turnaroundHours), parameters: params.filter((p) => p.name.trim()).map(fromDraft) }
      const saved = test ? await labService.updateTest(test.id, payload) : await labService.createTest(payload)
      toast.success(test ? 'Test updated' : 'Test added to the catalogue')
      onSaved(saved)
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
      size="xl"
      title={test ? `Edit ${test.name}` : 'Add a lab test'}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} loading={busy} disabled={!form.code || !form.name || !form.price}>
            Save test
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-3">
          <Input label="Code" required value={form.code} disabled={Boolean(test)} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} placeholder="e.g. CBC" />
          <Input label="Name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} wrapperClassName="sm:col-span-2" />
          <Input label="Category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder="e.g. Biochemistry" />
          <Input label="Price (₹)" required type="number" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />
          <Input label="Turnaround (hours)" type="number" value={form.turnaroundHours} onChange={(e) => setForm({ ...form, turnaroundHours: e.target.value })} />
          <Input label="Sample type" value={form.sampleType} onChange={(e) => setForm({ ...form, sampleType: e.target.value })} wrapperClassName="sm:col-span-2" />
          <div className="flex items-end pb-2">
            <Switch checked={form.isActive} onChange={(v) => setForm({ ...form, isActive: v })} label="Available to order" />
          </div>
        </div>
        <div>
          <p className="field-label">Parameters and reference ranges</p>
          <p className="mb-3 text-xs text-slate-500">Use low and high for numbers, or expected text (such as "Negative") for text results.</p>
          <div className="space-y-2">
            {params.map((p, i) => (
              <div key={i} className="grid grid-cols-2 gap-2 sm:grid-cols-12">
                <input className="field col-span-2 py-2 sm:col-span-4" placeholder="Parameter" value={p.name} onChange={(e) => setParams((l) => l.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} aria-label="Parameter name" />
                <input className="field py-2 sm:col-span-2" placeholder="Unit" value={p.unit} onChange={(e) => setParams((l) => l.map((x, j) => (j === i ? { ...x, unit: e.target.value } : x)))} aria-label="Unit" />
                <input className="field num py-2 sm:col-span-1" placeholder="Low" value={p.refLow} onChange={(e) => setParams((l) => l.map((x, j) => (j === i ? { ...x, refLow: e.target.value } : x)))} aria-label="Reference low" />
                <input className="field num py-2 sm:col-span-1" placeholder="High" value={p.refHigh} onChange={(e) => setParams((l) => l.map((x, j) => (j === i ? { ...x, refHigh: e.target.value } : x)))} aria-label="Reference high" />
                <input className="field py-2 sm:col-span-3" placeholder="or expected text" value={p.refText} onChange={(e) => setParams((l) => l.map((x, j) => (j === i ? { ...x, refText: e.target.value } : x)))} aria-label="Expected text" />
                <Button variant="ghost" size="icon" aria-label="Remove parameter" onClick={() => setParams((l) => l.filter((_, j) => j !== i))}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
          <Button variant="ghost" size="sm" className="mt-2" icon={<Plus className="h-4 w-4" />} onClick={() => setParams((l) => [...l, { name: '', unit: '', refLow: '', refHigh: '', refText: '' }])}>
            Add parameter
          </Button>
        </div>
      </div>
    </Modal>
  )
}

/** Test catalogue: used by lab staff and admins */
export default function LabTests() {
  const { data, loading, setData } = useApi(() => labService.tests(), [])
  const [q, setQ] = useState('')
  const [editing, setEditing] = useState<LabTest | null | 'new'>(null)
  const rows = (data ?? []).filter((t) => !q || t.name.toLowerCase().includes(q.toLowerCase()) || t.code.toLowerCase().includes(q.toLowerCase()) || t.category.toLowerCase().includes(q.toLowerCase()))

  return (
    <div>
      <PageHeader title="Test catalogue" description="Tests the lab offers, their prices and reference ranges. Results are flagged against these ranges automatically." actions={<Button icon={<Plus className="h-4 w-4" />} onClick={() => setEditing('new')}>Add test</Button>} />
      <SearchInput className="mb-4 max-w-sm" value={q} onChange={setQ} placeholder="Search tests" />
      <Card>
        <DataTable<LabTest>
          data={rows}
          loading={loading}
          rowKey={(t) => t.id}
          pageSize={20}
          onRowClick={(t) => setEditing(t)}
          empty={{ title: 'No tests found', icon: <TestTubes className="h-6 w-6" /> }}
          columns={[
            { key: 'code', header: 'Code', sortValue: (t) => t.code, render: (t) => <span className="num font-semibold">{t.code}</span> },
            { key: 'name', header: 'Test', sortValue: (t) => t.name, render: (t) => <span className="font-medium text-slate-900 dark:text-white">{t.name}</span> },
            { key: 'category', header: 'Category', sortValue: (t) => t.category, hideOnMobile: true, render: (t) => t.category },
            { key: 'params', header: 'Parameters', hideOnMobile: true, render: (t) => <span className="line-clamp-1 text-xs text-slate-500">{t.parameters.map((p) => `${p.name} (${refRangeText(p)})`).join(', ')}</span> },
            { key: 'tat', header: 'Turnaround', render: (t) => `${t.turnaroundHours} h` },
            { key: 'price', header: 'Price', sortValue: (t) => t.price, render: (t) => <span className="num font-semibold">{formatCurrency(t.price)}</span> },
            { key: 'status', header: '', render: (t) => (t.isActive ? <Badge tone="success">Active</Badge> : <Badge>Hidden</Badge>) },
            { key: 'edit', header: '', render: () => <Pencil className="h-4 w-4 text-slate-400" /> },
          ]}
        />
      </Card>
      {editing && (
        <TestEditor
          test={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(t) => {
            setData((list) => (list?.some((x) => x.id === t.id) ? list.map((x) => (x.id === t.id ? t : x)) : [...(list ?? []), t]))
            setEditing(null)
          }}
        />
      )}
    </div>
  )
}
