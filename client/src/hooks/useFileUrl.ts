import { useEffect, useState } from 'react'
import { getFileBlob } from '@/mock/files'

/** Turns a stored file URL into something an <img> or <a> can open (handles mock idb:// files) */
export function useFileUrl(url?: string): string | undefined {
  const [resolved, setResolved] = useState<string | undefined>(url && !url.startsWith('idb://') ? url : undefined)
  useEffect(() => {
    if (!url) {
      setResolved(undefined)
      return
    }
    if (!url.startsWith('idb://')) {
      setResolved(url)
      return
    }
    let objectUrl: string | undefined
    let cancelled = false
    void getFileBlob(url).then((blob) => {
      if (cancelled || !blob) return
      objectUrl = URL.createObjectURL(blob)
      setResolved(objectUrl)
    })
    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [url])
  return resolved
}

export async function openStoredFile(url: string): Promise<void> {
  if (!url.startsWith('idb://')) {
    window.open(url, '_blank', 'noopener')
    return
  }
  const blob = await getFileBlob(url)
  if (blob) window.open(URL.createObjectURL(blob), '_blank', 'noopener')
}
