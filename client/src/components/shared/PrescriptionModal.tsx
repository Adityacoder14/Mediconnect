import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Download, ScanText, ShieldCheck } from 'lucide-react'
import toast from 'react-hot-toast'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { useClinicSettings } from '@/hooks/useClinicSettings'
import { useFileUrl } from '@/hooks/useFileUrl'
import type { Prescription } from '@/types'
import { formatDate, formatDateTime } from '@/utils/format'
import { downloadPrescriptionPdf } from '@/utils/pdf'

export function MedicinesTable({ medicines }: { medicines: Prescription['medicines'] }) {
  return (
    <div className="scrollbar-thin overflow-x-auto rounded-xl border border-line dark:border-night-600">
      <table className="w-full min-w-[520px] text-left text-sm">
        <thead className="bg-slate-50 text-xs text-slate-500 dark:bg-night-900 dark:text-slate-400">
          <tr>
            <th className="px-3 py-2 font-semibold">Medicine</th>
            <th className="px-3 py-2 font-semibold">Dose</th>
            <th className="px-3 py-2 font-semibold">When</th>
            <th className="px-3 py-2 font-semibold">For</th>
            <th className="px-3 py-2 font-semibold">Instructions</th>
          </tr>
        </thead>
        <tbody>
          {medicines.map((m, i) => (
            <tr key={i} className="border-t border-line dark:border-night-700">
              <td className="px-3 py-2.5 font-semibold text-slate-900 dark:text-white">{m.name}</td>
              <td className="px-3 py-2.5">{m.dosage || '-'}</td>
              <td className="px-3 py-2.5">{m.frequency || '-'}</td>
              <td className="px-3 py-2.5">{m.duration || '-'}</td>
              <td className="px-3 py-2.5 text-slate-600 dark:text-slate-300">{m.instructions || '-'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function StoredImage({ url }: { url: string }) {
  const src = useFileUrl(url)
  if (!src) return <div className="h-40 animate-pulse rounded-xl bg-slate-100 dark:bg-night-700" />
  return <img src={src} alt="Original prescription" className="max-h-72 rounded-xl border border-line object-contain dark:border-night-600" />
}

export function PrescriptionModal({ prescription, onClose }: { prescription: Prescription | null; onClose: () => void }) {
  const settings = useClinicSettings()
  const [busy, setBusy] = useState(false)
  if (!prescription) return null
  const rx = prescription

  const download = async () => {
    setBusy(true)
    try {
      await downloadPrescriptionPdf(rx, settings)
      toast.success('Prescription downloaded')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={`Prescription ${rx.code}`}
      description={`${rx.doctor?.user?.name ?? 'Doctor'}, ${formatDateTime(rx.createdAt)}`}
      footer={
        <>
          <Link to={`/verify/${rx.code}`} target="_blank" className="mr-auto inline-flex items-center gap-1.5 self-center text-sm font-semibold text-brand-700 hover:underline dark:text-brand-300">
            <ShieldCheck className="h-4 w-4" /> Verification page
          </Link>
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
          <Button icon={<Download className="h-4 w-4" />} onClick={download} loading={busy}>
            Download PDF
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl bg-paper p-3 dark:bg-night-900">
            <p className="text-xs text-slate-500">Patient</p>
            <p className="font-semibold text-slate-900 dark:text-white">{rx.patient?.user?.name}</p>
            <p className="text-xs text-slate-500">{rx.patient?.code}</p>
          </div>
          <div className="rounded-xl bg-paper p-3 dark:bg-night-900">
            <p className="text-xs text-slate-500">Diagnosis</p>
            <p className="font-semibold text-slate-900 dark:text-white">{rx.diagnosis}</p>
            {rx.source === 'ocr' && (
              <Badge tone="violet" className="mt-1">
                <ScanText className="h-3 w-3" /> Digitised with OCR{rx.ocrConfidence ? `, ${Math.round(rx.ocrConfidence * 100)}%` : ''}
              </Badge>
            )}
          </div>
        </div>
        <MedicinesTable medicines={rx.medicines} />
        {rx.advice && (
          <div>
            <p className="text-xs font-semibold text-slate-500">Advice</p>
            <p className="mt-1 text-sm text-slate-700 dark:text-slate-200">{rx.advice}</p>
          </div>
        )}
        {rx.followUpDate && (
          <p className="text-sm">
            <span className="font-semibold">Follow-up:</span> {formatDate(rx.followUpDate)}
          </p>
        )}
        {rx.originalImage && (
          <div>
            <p className="mb-1.5 text-xs font-semibold text-slate-500">Original paper prescription</p>
            <StoredImage url={rx.originalImage} />
          </div>
        )}
      </div>
    </Modal>
  )
}
