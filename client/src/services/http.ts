/**
 * One shared Axios instance for every API call.
 *  - adds "Authorization: Bearer <token>" to each request
 *  - logs the user out if the server says the token is invalid (401)
 *  - in mock mode, answers requests from the built-in mock backend
 */
import axios from 'axios'
import { env } from '@/config/env'
import { mockAdapter } from '@/mock/adapter'
import { tokenStorage } from './tokenStorage'

export const http = axios.create({
  baseURL: env.apiUrl,
  timeout: 90_000, // OCR on a large photo can take a while
  ...(env.useMock ? { adapter: mockAdapter } : {}),
})

http.interceptors.request.use((config) => {
  const token = tokenStorage.get()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

let unauthorizedHandler: (() => void) | null = null

/** AuthContext registers what to do when the session expires */
export function onUnauthorized(handler: () => void): void {
  unauthorizedHandler = handler
}

http.interceptors.response.use(
  (response) => response,
  (error) => {
    const hadToken = Boolean(error.config?.headers?.Authorization)
    if (error.response?.status === 401 && hadToken) unauthorizedHandler?.()
    return Promise.reject(error)
  },
)
