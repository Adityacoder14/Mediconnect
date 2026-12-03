/**
 * Small random ID generator.
 * (crypto.randomUUID only works on https/localhost, so we use our own.)
 */
export function uid(prefix = ''): string {
  const random = Math.random().toString(36).slice(2, 10)
  const time = Date.now().toString(36).slice(-4)
  return `${prefix}${time}${random}`
}

export function randomCode(length = 6): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let out = ''
  for (let i = 0; i < length; i++) out += chars[Math.floor(Math.random() * chars.length)]
  return out
}
