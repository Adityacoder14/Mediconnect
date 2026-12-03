import { downloadText } from './download'

export interface CsvColumn<T> {
  header: string
  value: (row: T) => string | number | undefined | null
}

/** Exports rows to a CSV file that opens in Excel / Google Sheets */
export function exportCsv<T>(filename: string, rows: T[], columns: CsvColumn<T>[]): void {
  const escape = (v: unknown) => {
    const s = v === undefined || v === null ? '' : String(v)
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const lines = [columns.map((c) => escape(c.header)).join(',')]
  for (const row of rows) lines.push(columns.map((c) => escape(c.value(row))).join(','))
  // ﻿ makes Excel read the file as UTF-8 (so ₹ and names show correctly)
  downloadText('﻿' + lines.join('\n'), filename.endsWith('.csv') ? filename : `${filename}.csv`, 'text/csv;charset=utf-8')
}
