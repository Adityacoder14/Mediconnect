/**
 * Mock file storage. Uploaded files are kept in the browser's IndexedDB
 * and referenced with "idb://<id>" URLs. The real backend uploads
 * files to Cloudinary and returns normal https:// URLs instead.
 */
import { get, set } from 'idb-keyval'
import type { FileRef } from '@/types'
import { uid } from '@/utils/id'

export async function saveFile(file: File): Promise<FileRef> {
  const id = uid('f_')
  await set(`file:${id}`, file)
  return { url: `idb://${id}`, name: file.name, type: file.type || 'application/octet-stream', size: file.size }
}

export async function getFileBlob(url: string): Promise<Blob | undefined> {
  if (!url.startsWith('idb://')) return undefined
  return get<Blob>(`file:${url.slice('idb://'.length)}`)
}
