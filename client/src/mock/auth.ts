/**
 * Mock-only helpers for passwords and tokens.
 * The real backend uses bcrypt for passwords and jsonwebtoken for JWTs.
 */
import type { Role } from '@/types'

/** FNV-1a hash - NOT secure, only good enough for a browser demo. */
export function hashPassword(password: string): string {
  let h = 0x811c9dc5
  const s = `mediconnect-salt:${password}`
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return `fnv1a$${h.toString(16)}`
}

function base64UrlEncode(text: string): string {
  const bytes = new TextEncoder().encode(text)
  let binary = ''
  bytes.forEach((b) => (binary += String.fromCharCode(b)))
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function base64UrlDecode(text: string): string {
  const b64 = text.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((text.length + 3) % 4)
  const binary = atob(b64)
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0))
  return new TextDecoder().decode(bytes)
}

export interface TokenPayload {
  sub: string
  role: Role
  name: string
  iat: number
  exp: number
}

const SEVEN_DAYS = 7 * 24 * 60 * 60

/** Builds a JWT-shaped token: header.payload.signature */
export function signToken(user: { id: string; role: Role; name: string }): string {
  const iat = Math.floor(Date.now() / 1000)
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
  const payload = base64UrlEncode(JSON.stringify({ sub: user.id, role: user.role, name: user.name, iat, exp: iat + SEVEN_DAYS }))
  return `${header}.${payload}.mock-signature`
}

export function verifyToken(token: string): TokenPayload | null {
  try {
    const [, payload, signature] = token.split('.')
    if (signature !== 'mock-signature') return null
    const data = JSON.parse(base64UrlDecode(payload)) as TokenPayload
    if (data.exp * 1000 < Date.now()) return null
    return data
  } catch {
    return null
  }
}
