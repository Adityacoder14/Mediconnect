import { useState } from 'react'
import { format, parseISO } from 'date-fns'
import { FileText, FlaskConical, Stethoscope } from 'lucide-react'
import { LabStatusBadge } from '@/components/ui/Badge'
import { EmptyState } from '@/components/ui/EmptyState'
import type { LabOrder, PatientRecord, Prescription } from '@/types'
import { LabReportModal } from './LabReportModal'
import { PrescriptionModal } from './PrescriptionModal'

/** A patient's visits, newest first, each with its vitals, prescription and lab tests */
export function RecordTimeline({ record }: { record: PatientRecord }) {
  const [rx, setRx] = useState<Prescription | null>(null)
  const [lab, setLab] = useState<LabOrder | null>(null)

  if (!record.consultations.length) {
    return <EmptyState icon={<Stethoscope className="h-6 w-6" />} title="No visits recorded yet" description="Notes from each consultation will appear here." />
  }

  return (
    <>
      <ol className="relative ml-3 border-l-2 border-line dark:border-night-600">
        {record.consultations.map((c) => {
          const vit = record.vitals.find((v) => v.id === c.vitalsId)
          const prescription = record.prescriptions.find((p) => p.id === c.prescriptionId)
          const labs = record.labOrders.filter((o) => c.labOrderIds.includes(o.id))
          return (
            <li key={c.id} className="relative pb-8 pl-7 last:pb-2">
              <span className="absolute top-1 -left-[9px] h-4 w-4 rounded-full border-4 border-white bg-brand-600 dark:border-night-800 dark:bg-brand-400" aria-hidden />
              <p className="num text-xs font-semibold text-brand-700 dark:text-brand-300">{format(parseISO(c.date), 'd MMM yyyy')}</p>
              <div className="mt-1.5 rounded-2xl border border-line bg-white p-4 dark:border-night-600 dark:bg-night-800">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">{c.diagnosis}</p>
                    <p className="text-sm text-slate-500">
                      {c.doctor?.user?.name}, {c.doctor?.specialization}
                    </p>
                  </div>
                </div>
                <p className="mt-2 text-sm text-slate-700 dark:text-slate-200">
                  <span className="font-medium">Complaint:</span> {c.chiefComplaint}
                </p>
                {c.notes && <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{c.notes}</p>}
                {vit && (
                  <p className="num mt-2 text-xs text-slate-500">
                    {[vit.bpSystolic && `BP ${vit.bpSystolic}/${vit.bpDiastolic}`, vit.pulse && `Pulse ${vit.pulse}`, vit.temperature && `Temp ${vit.temperature}°F`, vit.spo2 && `SpO2 ${vit.spo2}%`, vit.weightKg && `Weight ${vit.weightKg} kg`]
                      .filter(Boolean)
                      .join(', ')}
                  </p>
                )}
                {(prescription || labs.length > 0) && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {prescription && (
                      <button type="button" onClick={() => setRx(prescription)} className="inline-flex items-center gap-1.5 rounded-lg bg-brand-50 px-2.5 py-1.5 text-xs font-semibold text-brand-800 hover:bg-brand-100 dark:bg-brand-500/15 dark:text-brand-200">
                        <FileText className="h-3.5 w-3.5" /> {prescription.code}: {prescription.medicines.length} medicines
                      </button>
                    )}
                    {labs.map((o) => (
                      <button key={o.id} type="button" onClick={() => setLab(o)} className="inline-flex items-center gap-1.5 rounded-lg bg-violet-50 px-2.5 py-1.5 text-xs font-semibold text-violet-800 hover:bg-violet-100 dark:bg-violet-500/15 dark:text-violet-200">
                        <FlaskConical className="h-3.5 w-3.5" /> {o.test?.code}
                        <LabStatusBadge status={o.status} />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </li>
          )
        })}
      </ol>
      <PrescriptionModal prescription={rx} onClose={() => setRx(null)} />
      <LabReportModal order={lab} onClose={() => setLab(null)} />
    </>
  )
}
