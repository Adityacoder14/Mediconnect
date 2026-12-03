import { useState } from 'react'
import { FileUp } from 'lucide-react'
import toast from 'react-hot-toast'
import { FlagBadge } from '@/components/shared/LabReportModal'
import { Button } from '@/components/ui/Button'
import { Textarea } from '@/components/ui/Field'
import { FileDropzone } from '@/components/ui/FileDropzone'
import { Modal } from '@/components/ui/Modal'
import { labService } from '@/services/lab.service'
import { uploadService } from '@/services/misc.service'
import type { FileRef, LabOrder } from '@/types'
import { cn } from '@/utils/cn'
import { getErrorMessage } from '@/utils/errors'
import { ageFromDob, fileSize, genderLabel } from '@/utils/format'
import { computeFlag, refRangeText } from '@/utils/lab'

/** Lab technician enters a value for each parameter; flags are worked out as they type */
export function ResultEntryModal({ order, onClose, onDone }: { order: LabOrder; onClose: () => void; onDone: (o: LabOrder) => void }) {
  const params = order.test?.parameters ?? []
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(params.map((p) => [p.name, order.results?.find((r) => r.parameter === p.name)?.value ?? ''])))
  const [remarks, setRemarks] = useState(order.remarks ?? '')
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)

  const filled = params.every((p) => values[p.name]?.trim())
  const flagged = params.filter((p) => values[p.name]?.trim() && computeFlag(p, values[p.name]) !== 'normal').length

  const submit = async () => {
    setBusy(true)
    try {
      let reportFile: FileRef | undefined
      if (file) reportFile = await uploadService.upload(file)
      const updated = await labService.submitResults(order.id, {
        results: params.map((p) => ({ parameter: p.name, value: values[p.name], flag: computeFlag(p, values[p.name]) })),
        remarks,
        reportFile,
      })
      toast.success(`Report ready. ${order.patient?.user?.name} and the doctor have been notified.`)
      onDone(updated)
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
      title={`Enter results: ${order.test?.name}`}
      description={`${order.code} for ${order.patient?.user?.name} (${ageFromDob(order.patient?.dob) ?? '-'} yrs, ${genderLabel(order.patient?.gender)})`}
      footer={
        <>
          <span className="mr-auto self-center text-sm text-slate-500">{flagged ? `${flagged} value(s) outside the reference range` : 'All entered values are normal'}</span>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit} loading={busy} disabled={!filled}>
            Submit report
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <div className="overflow-hidden rounded-xl border border-line dark:border-night-600">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500 dark:bg-night-900">
              <tr>
                <th className="px-3 py-2 font-semibold">Parameter</th>
                <th className="w-44 px-3 py-2 font-semibold">Result</th>
                <th className="px-3 py-2 font-semibold">Reference</th>
                <th className="w-28 px-3 py-2 font-semibold">Flag</th>
              </tr>
            </thead>
            <tbody>
              {params.map((p) => {
                const v = values[p.name] ?? ''
                const flag = v.trim() ? computeFlag(p, v) : null
                return (
                  <tr key={p.name} className="border-t border-line dark:border-night-700">
                    <td className="px-3 py-2 font-medium text-slate-800 dark:text-slate-100">{p.name}</td>
                    <td className="px-3 py-2">
                      <div className="relative">
                        <input
                          className={cn('field num py-1.5', p.unit ? 'pr-16' : '', flag && flag !== 'normal' && 'border-pulse-400 text-pulse-700 dark:text-pulse-200')}
                          value={v}
                          inputMode={p.refText !== undefined ? 'text' : 'decimal'}
                          list={p.refText !== undefined ? `opts-${p.name.replace(/\W/g, '')}` : undefined}
                          onChange={(e) => setValues((s) => ({ ...s, [p.name]: e.target.value }))}
                          aria-label={`${p.name} result`}
                        />
                        {p.refText !== undefined && (
                          <datalist id={`opts-${p.name.replace(/\W/g, '')}`}>
                            {[p.refText, 'Positive', 'Negative', 'Trace', 'Present', 'Absent'].map((o) => (
                              <option key={o} value={o} />
                            ))}
                          </datalist>
                        )}
                        {p.unit && <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-xs text-slate-400">{p.unit}</span>}
                      </div>
                    </td>
                    <td className="num px-3 py-2 text-slate-600 dark:text-slate-300">{refRangeText(p)}</td>
                    <td className="px-3 py-2">{flag ? <FlagBadge flag={flag} /> : <span className="text-xs text-slate-400">-</span>}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <Textarea label="Remarks (optional)" rows={2} value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="e.g. Sample slightly haemolysed. Correlate clinically." />
        <div>
          <p className="field-label">Attach the instrument report (optional)</p>
          {file ? (
            <div className="flex items-center justify-between rounded-xl border border-line px-4 py-3 text-sm dark:border-night-600">
              <span className="inline-flex items-center gap-2">
                <FileUp className="h-4 w-4 text-brand-600" /> {file.name} ({fileSize(file.size)})
              </span>
              <button type="button" onClick={() => setFile(null)} className="text-xs font-semibold text-pulse-600">
                Remove
              </button>
            </div>
          ) : (
            <FileDropzone accept="image/*,application/pdf" onFile={setFile} title="Drop a PDF or image of the report" hint="Saved with the report so the patient can download it. Max 8 MB." />
          )}
        </div>
      </div>
    </Modal>
  )
}
