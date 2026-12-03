/**
 * A tiny Express-like router for the mock backend.
 *   api.get('/appointments/:id', handler, { roles: ['doctor'] })
 * Each handler receives a context with the database, the logged-in user,
 * URL params, query string and request body - just like req/res in Express.
 */
import type { Role } from '@/types'
import { verifyToken } from './auth'
import { publish } from './bus'
import { invalidateCache, loadDb, saveDb, type Db, type StoredUser } from './db'

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export interface Ctx {
  db: Db
  user: StoredUser | null
  params: Record<string, string>
  query: Record<string, string>
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  body: any
  /** Queue a real-time event; it is sent after the change is saved */
  emit: (event: string, payload?: unknown) => void
  /** The logged-in user (throws 401 when nobody is logged in) */
  me: () => StoredUser
}

type Handler = (ctx: Ctx) => unknown | Promise<unknown>

interface RouteOptions {
  roles?: Role[]
  public?: boolean
}

interface RouteDef {
  method: string
  path: string
  regex: RegExp
  keys: string[]
  handler: Handler
  roles?: Role[]
  isPublic?: boolean
}

const routes: RouteDef[] = []

function register(method: string, path: string, handler: Handler, opts: RouteOptions = {}) {
  const keys: string[] = []
  const pattern = path.replace(/:([a-zA-Z]+)/g, (_m, key: string) => {
    keys.push(key)
    return '([^/]+)'
  })
  routes.push({ method, path, regex: new RegExp(`^${pattern}/?$`), keys, handler, roles: opts.roles, isPublic: opts.public })
}

export const api = {
  get: (path: string, handler: Handler, opts?: RouteOptions) => register('GET', path, handler, opts),
  post: (path: string, handler: Handler, opts?: RouteOptions) => register('POST', path, handler, opts),
  patch: (path: string, handler: Handler, opts?: RouteOptions) => register('PATCH', path, handler, opts),
  put: (path: string, handler: Handler, opts?: RouteOptions) => register('PUT', path, handler, opts),
  delete: (path: string, handler: Handler, opts?: RouteOptions) => register('DELETE', path, handler, opts),
}

export interface MockRequest {
  method: string
  path: string
  query: Record<string, string>
  body: unknown
  token?: string
}

export async function dispatch(req: MockRequest): Promise<{ status: number; data: unknown }> {
  const method = req.method.toUpperCase()
  let match: { def: RouteDef; params: Record<string, string> } | null = null
  for (const def of routes) {
    if (def.method !== method) continue
    const m = req.path.match(def.regex)
    if (m) {
      const params: Record<string, string> = {}
      def.keys.forEach((k, i) => (params[k] = decodeURIComponent(m[i + 1])))
      match = { def, params }
      break
    }
  }
  if (!match) throw new ApiError(404, `The mock API has no route for ${method} ${req.path}`)

  const db = loadDb()
  let user: StoredUser | null = null
  if (req.token) {
    const payload = verifyToken(req.token)
    if (payload) user = db.users.find((u) => u.id === payload.sub) ?? null
    else if (!match.def.isPublic) throw new ApiError(401, 'Your session has expired. Please log in again.')
  }

  if (!match.def.isPublic) {
    if (!user) throw new ApiError(401, 'Please log in to continue.')
    if (!user.isActive) throw new ApiError(403, 'Your account is deactivated. Please contact the clinic.')
    if (match.def.roles && !match.def.roles.includes(user.role)) throw new ApiError(403, 'You do not have permission to do this.')
  }

  const events: { event: string; payload?: unknown }[] = []
  const ctx: Ctx = {
    db,
    user,
    params: match.params,
    query: req.query,
    body: req.body ?? {},
    emit: (event, payload) => events.push({ event, payload }),
    me: () => {
      if (!user) throw new ApiError(401, 'Please log in to continue.')
      return user
    },
  }

  try {
    const data = await match.def.handler(ctx)
    if (method !== 'GET') saveDb(db)
    for (const e of events) publish(e.event, e.payload)
    return { status: method === 'POST' ? 201 : 200, data: data === undefined ? { ok: true } : data }
  } catch (err) {
    invalidateCache() // drop half-finished changes
    throw err
  }
}
