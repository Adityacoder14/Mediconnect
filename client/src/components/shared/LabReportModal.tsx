import { AlertTriangle, Download } from 'lucide-react'
import toast from 'react-hot-toast'
import { LabStatusBadge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { useClinicSettings } from '@/hooks/useClinicSettings'
import type { LabOrder, LabResult } from '@/types'
import { cn } from '@/utils/cn'
import { formatDateTime } from '@/utils/format'
import { downloadLabReportPdf } from '@/utils/pdf'
import { FileLink } from './FileLink'

export function FlagBadge({ flag }: { flag: LabResult['flag'] }) {
  if (flag === 'normal') return <span className="text-xs text-slate-400">Normal</span>
  const label = flag === 'high' ? 'High' : flag === 'low' ? 'Low' : 'Abnormal'
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-pulse-50 px-2 py-0.5 text-xs font-bold text-pulse-700 ring-1 ring-pulse-200 dark:bg-pulse-500/15 dark:text-pulse-200 dark:ring-pulse-500/30">
      {flag === 'high' ? '▲' : flag === 'low' ? '▼' : '!'} {label}
    </span>
  )
}

export function ResultsTable({ results }: { results: LabResult[] }) {
  return (
    <div className="scrollbar-thin overflow-x-auto rounded-xl border border-line dark:border-night-600">
      <table className="w-full min-w-[480px] text-left text-sm">
        <thead className="bg-slate-50 text-xs text-slate-500 dark:bg-night-900 dark:text-slate-400">
          <tr>
            <th className="px-3 py-2 font-semibold">Parameter</th>
            <th className="px-3 py-2 font-semibold">Result</th>
            <th className="px-3 py-2 font-semibold">Reference range</th>
            <th className="px-3 py-2 font-semibold">Flag</th>
          </tr>
        </thead>
        <tbody>
          {results.map((r) => (
            <tr key={r.parameter} className={cn('border-t border-line dark:border-night-700', r.flag !== 'normal' && 'bg-pulse-50/40 dark:bg-pulse-500/5')}>
              <td className="px-3 py-2.5 font-medium text-slate-800 dark:text-slate-100">{r.parameter}</td>
              <td className={cn('num px-3 py-2.5 font-semibold', r.flag !== 'normal' ? 'text-pulse-700 dark:text-pulse-200' : 'text-slate-900 dark:text-white')}>
                {r.value} <span className="font-normal text-slate-500">{r.unit}</span>
              </td>
              <td className="num px-3 py-2.5 text-slate-600 dark:text-slate-300">{r.refRange}</td>
              <td className="px-3 py-2.5">
                <FlagBadge flag={r.flag} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function LabReportModal({ order, onClose }: { order: LabOrder | null; onClose: () => void }) {
  const settings = useClinicSettings()
  if (!order) return null
  const abnormal = order.results?.filter((r) => r.flag !== 'normal').length ?? 0
  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={order.test?.name ?? 'Lab report'}
      description={`${order.code}, ${order.patient?.user?.name ?? ''}`}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
          {order.status === 'completed' && (
            <Button
              icon={<Download className="h-4 w-4" />}
              onClick={() => {
                downloadLabReportPdf(order, settings)
                toast.success('Report downloaded')
              }}
            >
              Download PDF
            </Button>
          )}
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <LabStatusBadge status={order.status} />
          <span className="text-slate-500">Ordered {formatDateTime(order.orderedAt)}</span>
          {order.completedAt && <span className="text-slate-500">Reported {formatDateTime(order.completedAt)}</span>}
          {order.doctor && <span className="text-slate-500">Referred by {order.doctor.user?.name}</span>}
        </div>
        {order.status !== 'completed' ? (
          <p className="rounded-xl bg-paper p-4 text-sm text-slate-600 dark:bg-night-900 dark:text-slate-300">
            Results are not ready yet. You will get a notification as soon as the lab uploads them.
          </p>
        ) : (
          <>
            {abnormal > 0 && (
              <p className="flex items-center gap-2 rounded-xl bg-pulse-50 px-3 py-2 text-sm font-medium text-pulse-700 dark:bg-pulse-500/10 dark:text-pulse-200">
                <AlertTriangle className="h-4 w-4" /> {abnormal} value{abnormal > 1 ? 's are' : ' is'} outside the reference range. Discuss these with your doctor.
              </p>
            )}
            <ResultsTable results={order.results ?? []} />
            {order.remarks && (
              <p className="text-sm text-slate-600 dark:text-slate-300">
                <span className="font-semibold">Remarks:</span> {order.remarks}
              </p>
            )}
            {order.reportFile && <FileLink file={order.reportFile} />}
            {order.technician && <p className="text-xs text-slate-500">Verified by {order.technician.name}</p>}
          </>
        )}
      </div>
    </Modal>
  )
}
