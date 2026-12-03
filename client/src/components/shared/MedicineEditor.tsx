import { Plus, Trash2 } from 'lucide-react'
import { MEDICINES } from '@/ai/medicineList'
import { Button } from '@/components/ui/Button'
import { FREQUENCIES, INSTRUCTIONS } from '@/config/constants'
import type { Medicine } from '@/types'
import { cn } from '@/utils/cn'

export const emptyMedicine = (): Medicine => ({ name: '', dosage: '', frequency: '', duration: '', instructions: '' })

interface MedicineEditorProps {
  value: Medicine[]
  onChange: (meds: Medicine[]) => void
  /** optional per-row confidence (0..1) from OCR, shown as a coloured bar */
  confidence?: number[]
  allergies?: string[]
}

/** Editable list of medicines for a prescription, with autocomplete */
export function MedicineEditor({ value, onChange, confidence, allergies = [] }: MedicineEditorProps) {
  const update = (i: number, patch: Partial<Medicine>) => onChange(value.map((m, idx) => (idx === i ? { ...m, ...patch } : m)))
  const remove = (i: number) => onChange(value.filter((_, idx) => idx !== i))
  const allergyHit = (name: string) => allergies.find((a) => a && name.toLowerCase().includes(a.toLowerCase().split(' ')[0]))

  return (
    <div className="space-y-3">
      <datalist id="medicine-options">
        {MEDICINES.map((m) => (
          <option key={m} value={m} />
        ))}
      </datalist>
      <datalist id="frequency-options">
        {FREQUENCIES.map((f) => (
          <option key={f} value={f} />
        ))}
      </datalist>
      <datalist id="instruction-options">
        {INSTRUCTIONS.map((f) => (
          <option key={f} value={f} />
        ))}
      </datalist>

      {value.map((m, i) => {
        const conf = confidence?.[i]
        const hit = m.name ? allergyHit(m.name) : undefined
        return (
          <div key={i} className={cn('rounded-xl border p-3', hit ? 'border-pulse-300 bg-pulse-50/40 dark:border-pulse-500/40 dark:bg-pulse-500/5' : 'border-line dark:border-night-600')}>
            <div className="grid gap-2 sm:grid-cols-12">
              <div className="sm:col-span-3">
                <label className="mb-1 block text-xs font-medium text-slate-500" htmlFor={`med-name-${i}`}>
                  Medicine {i + 1}
                </label>
                <input id={`med-name-${i}`} list="medicine-options" className="field py-2" value={m.name} onChange={(e) => update(i, { name: e.target.value })} placeholder="e.g. Paracetamol" />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-slate-500" htmlFor={`med-dose-${i}`}>
                  Dose
                </label>
                <input id={`med-dose-${i}`} className="field py-2" value={m.dosage} onChange={(e) => update(i, { dosage: e.target.value })} placeholder="650 mg" />
              </div>
              <div className="sm:col-span-4">
                <label className="mb-1 block text-xs font-medium text-slate-500" htmlFor={`med-freq-${i}`}>
                  When
                </label>
                <input id={`med-freq-${i}`} list="frequency-options" className="field py-2" value={m.frequency} onChange={(e) => update(i, { frequency: e.target.value })} placeholder="1-0-1 (Twice daily)" />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-slate-500" htmlFor={`med-dur-${i}`}>
                  For
                </label>
                <input id={`med-dur-${i}`} className="field py-2" value={m.duration} onChange={(e) => update(i, { duration: e.target.value })} placeholder="5 days" />
              </div>
              <div className="flex items-end sm:col-span-1">
                <Button variant="ghost" size="icon" onClick={() => remove(i)} aria-label={`Remove medicine ${i + 1}`} className="text-slate-400 hover:text-pulse-600">
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
              <div className="sm:col-span-12">
                <input list="instruction-options" className="field py-2" value={m.instructions} onChange={(e) => update(i, { instructions: e.target.value })} placeholder="Instructions, e.g. After food" aria-label={`Instructions for medicine ${i + 1}`} />
              </div>
            </div>
            {(conf !== undefined || hit) && (
              <div className="mt-2 flex flex-wrap items-center gap-3 text-xs">
                {conf !== undefined && (
                  <span className={cn('inline-flex items-center gap-1.5 font-medium', conf >= 0.8 ? 'text-emerald-700 dark:text-emerald-300' : conf >= 0.6 ? 'text-amber-700 dark:text-amber-300' : 'text-pulse-700 dark:text-pulse-300')}>
                    <span className={cn('h-2 w-2 rounded-full', conf >= 0.8 ? 'bg-emerald-500' : conf >= 0.6 ? 'bg-amber-500' : 'bg-pulse-500')} />
                    OCR confidence {Math.round(conf * 100)}%{conf < 0.8 ? ', please check this row' : ''}
                  </span>
                )}
                {hit && <span className="font-semibold text-pulse-700 dark:text-pulse-300">Allergy alert: patient is allergic to {hit}</span>}
              </div>
            )}
          </div>
        )
      })}
      <Button variant="secondary" size="sm" icon={<Plus className="h-4 w-4" />} onClick={() => onChange([...value, emptyMedicine()])}>
        Add medicine
      </Button>
    </div>
  )
}
