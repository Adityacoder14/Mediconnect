import { Paperclip } from 'lucide-react'
import { openStoredFile } from '@/hooks/useFileUrl'
import type { FileRef } from '@/types'
import { fileSize } from '@/utils/format'

export function FileLink({ file }: { file: FileRef }) {
  return (
    <button
      type="button"
      onClick={() => void openStoredFile(file.url)}
      className="inline-flex max-w-full items-center gap-2 rounded-xl border border-line px-3 py-2 text-sm hover:border-brand-300 hover:bg-brand-50/50 dark:border-night-600 dark:hover:bg-night-700"
    >
      <Paperclip className="h-4 w-4 shrink-0 text-brand-600" />
      <span className="truncate font-medium text-slate-800 dark:text-slate-100">{file.name}</span>
      <span className="shrink-0 text-xs text-slate-500">{fileSize(file.size)}</span>
    </button>
  )
}
