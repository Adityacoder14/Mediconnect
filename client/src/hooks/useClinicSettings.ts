import { useEffect, useState } from 'react'
import { CLINIC } from '@/mock/seedData'
import { realtime } from '@/services/realtime'
import { settingsService } from '@/services/misc.service'
import type { ClinicSettings } from '@/types'

let cached: ClinicSettings | null = null
let pending: Promise<ClinicSettings> | null = null

function fetchSettings(): Promise<ClinicSettings> {
  if (!pending) {
    pending = settingsService
      .get()
      .then((s) => (cached = s))
      .finally(() => (pending = null))
  }
  return pending
}

/** Clinic name, address and tax settings (used in PDFs and headers) */
export function useClinicSettings(): ClinicSettings {
  const [settings, setSettings] = useState<ClinicSettings>(cached ?? CLINIC)
  useEffect(() => {
    let alive = true
    void fetchSettings().then((s) => alive && setSettings(s)).catch(() => undefined)
    const off = realtime.on('settings:changed', () => {
      cached = null
      void fetchSettings().then((s) => alive && setSettings(s))
    })
    return () => {
      alive = false
      off()
    }
  }, [])
  return settings
}

export async function getClinicSettings(): Promise<ClinicSettings> {
  return cached ?? fetchSettings().catch(() => CLINIC)
}
