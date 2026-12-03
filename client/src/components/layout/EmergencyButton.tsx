import { useState } from 'react'
import { MapPin, Phone, Siren } from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { EMERGENCY_NUMBERS } from '@/config/constants'

/** SOS button for patients: emergency numbers and nearest hospitals */
export function EmergencyButton() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 rounded-xl bg-pulse-50 px-3 py-2 text-sm font-semibold text-pulse-700 ring-1 ring-pulse-200 hover:bg-pulse-100 dark:bg-pulse-500/10 dark:text-pulse-200 dark:ring-pulse-500/30"
      >
        <Siren className="h-4 w-4" />
        <span className="hidden sm:inline">Emergency</span>
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="Emergency help" description="If someone's life is in danger, call now. Do not wait for an online consultation." size="sm">
        <div className="space-y-2">
          {EMERGENCY_NUMBERS.map((e) => (
            <a
              key={e.number}
              href={`tel:${e.number}`}
              className="flex items-center justify-between rounded-xl border border-line px-4 py-3 hover:border-pulse-300 hover:bg-pulse-50 dark:border-night-600 dark:hover:bg-pulse-500/10"
            >
              <span className="text-sm font-medium text-slate-800 dark:text-slate-100">{e.label}</span>
              <span className="num inline-flex items-center gap-2 text-lg font-bold text-pulse-600">
                <Phone className="h-4 w-4" /> {e.number}
              </span>
            </a>
          ))}
          <a
            href="https://www.google.com/maps/search/hospital+emergency+near+me"
            target="_blank"
            rel="noreferrer"
            className="mt-2 flex items-center justify-center gap-2 rounded-xl bg-pulse-600 px-4 py-3 text-sm font-semibold text-white hover:bg-pulse-700"
          >
            <MapPin className="h-4 w-4" /> Find the nearest hospital
          </a>
        </div>
      </Modal>
    </>
  )
}
