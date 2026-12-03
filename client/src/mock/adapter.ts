/**
 * Axios adapter that sends requests to the mock backend instead of the network.
 * Axios calls this function for every request when VITE_USE_MOCK=true.
 * The rest of the app does not know the difference - it just uses axios.
 */
import { AxiosError, AxiosHeaders, type AxiosAdapter, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios'
import { ApiError } from './router'

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

function parseBody(data: unknown): unknown {
  if (data instanceof FormData) {
    const out: Record<string, unknown> = {}
    data.forEach((value, key) => (out[key] = value))
    return out
  }
  if (typeof data === 'string' && data.length) {
    try {
      return JSON.parse(data)
    } catch {
      return data
    }
  }
  return data ?? {}
}

function toQuery(config: InternalAxiosRequestConfig, url: URL): Record<string, string> {
  const query: Record<string, string> = {}
  url.searchParams.forEach((v, k) => (query[k] = v))
  const params = (config.params ?? {}) as Record<string, unknown>
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') query[k] = String(v)
  }
  return query
}

export const mockAdapter: AxiosAdapter = async (config) => {
  const { dispatch, ensureRoutes } = await import('./server')
  ensureRoutes()
  // A short random delay so loading states look realistic
  await sleep(120 + Math.random() * 230)

  const url = new URL(config.url ?? '/', 'http://mock.local')
  const auth = config.headers?.Authorization ?? config.headers?.authorization
  const token = typeof auth === 'string' && auth.startsWith('Bearer ') ? auth.slice(7) : undefined

  const build = (status: number, data: unknown): AxiosResponse => ({
    data,
    status,
    statusText: status < 400 ? 'OK' : 'Error',
    headers: new AxiosHeaders({ 'content-type': 'application/json' }),
    config,
    request: { mock: true },
  })

  try {
    const result = await dispatch({
      method: config.method ?? 'get',
      path: url.pathname,
      query: toQuery(config, url),
      body: parseBody(config.data),
      token,
    })
    // structuredClone so components never edit the "database" objects directly
    return build(result.status, structuredClone(result.data))
  } catch (err) {
    const status = err instanceof ApiError ? err.status : 500
    const message = err instanceof Error ? err.message : 'Unexpected error in the mock API.'
    if (!(err instanceof ApiError)) console.error('[mock api]', err)
    const response = build(status, { message })
    throw new AxiosError(message, status >= 500 ? AxiosError.ERR_BAD_RESPONSE : AxiosError.ERR_BAD_REQUEST, config, response.request, response)
  }
}
