import { AlertTriangle, Droplet, HeartPulse, Phone } from 'lucide-react'
import { Avatar } from '@/components/ui/Avatar'
import { Badge } from '@/components/ui/Badge'
import type { Patient, Vitals } from '@/types'
import { ageFromDob, formatDate, genderLabel } from '@/utils/format'

/** Compact patient header used in consultation and EMR pages */
export function PatientSummary({ patient, latestVitals }: { patient: Patient; latestVitals?: Vitals }) {
  const age = ageFromDob(patient.dob)
  const name = patient.user?.name ?? 'Patient'
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Avatar name={name} src={patient.user?.avatar} size="lg" />
        <div className="min-w-0">
          <p className="truncate text-lg font-bold text-slate-900 dark:text-white">{name}</p>
          <p className="text-sm text-slate-500">
            {patient.code}
            {age !== null ? `, ${age} yrs` : ''}, {genderLabel(patient.gender)}
          </p>
          {patient.user?.phone && (
            <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-slate-500">
              <Phone className="h-3 w-3" /> {patient.user.phone}
            </p>
          )}
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        {patient.bloodGroup && (
          <Badge tone="danger">
            <Droplet className="h-3 w-3" /> {patient.bloodGroup}
          </Badge>
        )}
        {patient.chronicConditions.map((c) => (
          <Badge key={c} tone="info">
            {c}
          </Badge>
        ))}
      </div>
      <div>
        <p className="mb-1.5 text-xs font-semibold text-slate-500">Allergies</p>
        {patient.allergies.length ? (
          <div className="flex flex-wrap gap-1.5">
            {patient.allergies.map((a) => (
              <span key={a} className="inline-flex items-center gap-1 rounded-lg bg-pulse-50 px-2 py-1 text-xs font-semibold text-pulse-700 ring-1 ring-pulse-200 dark:bg-pulse-500/10 dark:text-pulse-200 dark:ring-pulse-500/30">
                <AlertTriangle className="h-3 w-3" /> {a}
              </span>
            ))}
          </div>
        ) : (
          <p className="text-sm text-slate-500">No known allergies</p>
        )}
      </div>
      {latestVitals && (
        <div>
          <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-500">
            <HeartPulse className="h-3.5 w-3.5" /> Last vitals, {formatDate(latestVitals.recordedAt)}
          </p>
          <dl className="grid grid-cols-3 gap-2 text-center">
            {[
              ['BP', latestVitals.bpSystolic ? `${latestVitals.bpSystolic}/${latestVitals.bpDiastolic}` : '-'],
              ['Pulse', latestVitals.pulse ?? '-'],
              ['SpO2', latestVitals.spo2 ? `${latestVitals.spo2}%` : '-'],
              ['Temp', latestVitals.temperature ? `${latestVitals.temperature}°F` : '-'],
              ['Weight', latestVitals.weightKg ? `${latestVitals.weightKg} kg` : '-'],
              ['Sugar', latestVitals.bloodSugar ?? '-'],
            ].map(([k, v]) => (
              <div key={k} className="rounded-lg bg-paper px-2 py-1.5 dark:bg-night-900">
                <dt className="text-[11px] text-slate-500">{k}</dt>
                <dd className="num text-sm font-semibold text-slate-900 dark:text-white">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
      {patient.emergencyContact?.name && (
        <p className="text-xs text-slate-500">
          Emergency contact: {patient.emergencyContact.name} ({patient.emergencyContact.relation}), {patient.emergencyContact.phone}
        </p>
      )}
    </div>
  )
}
