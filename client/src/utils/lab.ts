import type { LabParameter, LabResult } from '@/types'

/** Compares a lab value with its reference range: normal, high, low or abnormal */
export function computeFlag(param: Pick<LabParameter, 'refLow' | 'refHigh' | 'refText'>, value: string): LabResult['flag'] {
  if (param.refText !== undefined) {
    return value.trim().toLowerCase() === param.refText.toLowerCase() ? 'normal' : 'abnormal'
  }
  const n = Number(value)
  if (value.trim() === '' || Number.isNaN(n)) return 'abnormal'
  if (param.refLow !== undefined && n < param.refLow) return 'low'
  if (param.refHigh !== undefined && n > param.refHigh) return 'high'
  return 'normal'
}

/** "12 - 16.5", "< 100", "> 40" or the expected text */
export function refRangeText(param: Pick<LabParameter, 'refLow' | 'refHigh' | 'refText'>): string {
  if (param.refText !== undefined) return param.refText
  if (param.refLow !== undefined && param.refHigh !== undefined) return `${param.refLow} - ${param.refHigh}`
  if (param.refHigh !== undefined) return `< ${param.refHigh}`
  if (param.refLow !== undefined) return `> ${param.refLow}`
  return '-'
}
