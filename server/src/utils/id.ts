/**
 * Readable string IDs such as "a_m3k9x2ab1c" (prefix tells you the collection).
 * They are used as MongoDB _id values, so URLs and logs stay easy to read.
 */
import { randomBytes } from 'node:crypto'

export function uid(prefix = ''): string {
  const time = Date.now().toString(36).slice(-4)
  const random = randomBytes(6).toString('base64url').replace(/[-_]/g, '').toLowerCase().slice(0, 8).padEnd(8, '0')
  return `${prefix}${time}${random}`
}

export function randomCode(length = 6): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const bytes = randomBytes(length)
  let out = ''
  for (let i = 0; i < length; i++) out += chars[bytes[i] % chars.length]
  return out
}
