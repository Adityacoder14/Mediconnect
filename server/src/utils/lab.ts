import type { LabParameter, LabResult } from '../shared/types.js'

/** Compares a lab value with its reference range: normal, high, low or abnormal */
export function computeFlag(param: Pick<LabParameter, 'refLow' | 'refHigh' | 'refText'>, value: string): LabResult['flag'] {
  if (param.refText !== undefined && param.refText !== null) {
    return value.trim().toLowerCase() === param.refText.toLowerCase() ? 'normal' : 'abnormal'
  }
  const n = Number(value)
  if (value.trim() === '' || Number.isNaN(n)) return 'abnormal'
  if (param.refLow !== undefined && param.refLow !== null && n < param.refLow) return 'low'
  if (param.refHigh !== undefined && param.refHigh !== null && n > param.refHigh) return 'high'
  return 'normal'
}

/** "12 - 16.5", "< 100", "> 40" or the expected text */
export function refRangeText(param: Pick<LabParameter, 'refLow' | 'refHigh' | 'refText'>): string {
  const has = (v: unknown) => v !== undefined && v !== null
  if (has(param.refText)) return param.refText!
  if (has(param.refLow) && has(param.refHigh)) return `${param.refLow} - ${param.refHigh}`
  if (has(param.refHigh)) return `< ${param.refHigh}`
  if (has(param.refLow)) return `> ${param.refLow}`
  return '-'
}
