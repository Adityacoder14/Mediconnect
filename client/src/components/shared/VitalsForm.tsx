import type { Vitals } from '@/types'

export type VitalsDraft = Partial<Record<'bpSystolic' | 'bpDiastolic' | 'pulse' | 'temperature' | 'spo2' | 'weightKg' | 'bloodSugar', string>>

const FIELDS: { key: keyof VitalsDraft; label: string; unit: string; placeholder: string; step?: string }[] = [
  { key: 'bpSystolic', label: 'BP systolic', unit: 'mmHg', placeholder: '120' },
  { key: 'bpDiastolic', label: 'BP diastolic', unit: 'mmHg', placeholder: '80' },
  { key: 'pulse', label: 'Pulse', unit: 'bpm', placeholder: '72' },
  { key: 'temperature', label: 'Temperature', unit: '°F', placeholder: '98.6', step: '0.1' },
  { key: 'spo2', label: 'SpO2', unit: '%', placeholder: '98' },
  { key: 'weightKg', label: 'Weight', unit: 'kg', placeholder: '70', step: '0.1' },
  { key: 'bloodSugar', label: 'Blood sugar', unit: 'mg/dL', placeholder: '110' },
]

export function vitalsDraftToNumbers(d: VitalsDraft): Partial<Vitals> {
  const out: Partial<Vitals> = {}
  for (const f of FIELDS) {
    const v = d[f.key]
    if (v !== undefined && v !== '') (out as Record<string, number>)[f.key] = Number(v)
  }
  return out
}

/** Grid of vital-sign inputs (BP, pulse, temperature ...) */
export function VitalsForm({ value, onChange, only }: { value: VitalsDraft; onChange: (v: VitalsDraft) => void; only?: (keyof VitalsDraft)[] }) {
  const fields = only ? FIELDS.filter((f) => only.includes(f.key)) : FIELDS
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {fields.map((f) => (
        <div key={f.key}>
          <label className="mb-1 block text-xs font-medium text-slate-500" htmlFor={`vital-${f.key}`}>
            {f.label}
          </label>
          <div className="relative">
            <input
              id={`vital-${f.key}`}
              type="number"
              inputMode="decimal"
              step={f.step ?? '1'}
              min="0"
              className="field num py-2 pr-14"
              placeholder={f.placeholder}
              value={value[f.key] ?? ''}
              onChange={(e) => onChange({ ...value, [f.key]: e.target.value })}
            />
            <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-slate-400">{f.unit}</span>
          </div>
        </div>
      ))}
    </div>
  )
}
