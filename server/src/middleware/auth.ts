/**
 * Authentication (who are you?) and authorisation (are you allowed?).
 *
 *   router.get('/users', requireAuth('admin'), handler)   -> admins only
 *   router.get('/appointments', requireAuth(), handler)    -> any logged-in user
 *   router.get('/doctors', handler)                        -> public (req.user is set if a valid token was sent)
 */
import type { NextFunction, Request, Response } from 'express'
import jwt, { type SignOptions } from 'jsonwebtoken'
import { config } from '../config/env.js'
import { User } from '../models/index.js'
import type { UserFields } from '../models/User.js'
import type { Role } from '../shared/types.js'
import { ApiError } from '../utils/ApiError.js'

export interface AuthUser extends Omit<UserFields, 'passwordHash'> {
  id: string
}

export interface TokenPayload {
  sub: string
  role: Role
  name: string
  iat: number
  exp: number
}

declare module 'express-serve-static-core' {
  interface Request {
    /** The logged-in user, when a valid token was sent */
    user?: AuthUser
    /** Set when a token was sent but it is invalid or expired */
    authError?: string
    /** Per-request cache (e.g. the patient profile of the logged-in user) */
    cache?: Record<string, unknown>
  }
}

export function signToken(user: { id: string; role: Role; name: string }): string {
  return jwt.sign({ sub: user.id, role: user.role, name: user.name }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn as SignOptions['expiresIn'],
  })
}

export function verifyToken(token: string): TokenPayload | null {
  try {
    return jwt.verify(token, config.jwtSecret) as TokenPayload
  } catch {
    return null
  }
}

/** Runs on every request: reads "Authorization: Bearer <token>" and loads the user */
export async function loadUser(req: Request, _res: Response, next: NextFunction): Promise<void> {
  const header = req.headers.authorization
  const token = header?.startsWith('Bearer ') ? header.slice(7).trim() : ''
  req.cache = {}
  if (!token) return next()
  const payload = verifyToken(token)
  if (!payload) {
    req.authError = 'Your session has expired. Please log in again.'
    return next()
  }
  const user = await User.findById(payload.sub).lean()
  if (!user) {
    req.authError = 'Your account no longer exists. Please log in again.'
    return next()
  }
  const { _id, ...rest } = user
  req.user = { id: _id, ...rest } as AuthUser
  next()
}

/** Blocks the request unless a user is logged in (and has one of the roles, if given) */
export function requireAuth(...roles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(new ApiError(401, req.authError ?? 'Please log in to continue.'))
    if (!req.user.isActive) return next(new ApiError(403, 'Your account is deactivated. Please contact the clinic.'))
    if (roles.length && !roles.includes(req.user.role)) return next(new ApiError(403, 'You do not have permission to do this.'))
    next()
  }
}

/** The logged-in user (use inside handlers protected by requireAuth) */
export function me(req: Request): AuthUser {
  if (!req.user) throw new ApiError(401, 'Please log in to continue.')
  return req.user
}
