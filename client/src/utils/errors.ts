import { isAxiosError } from 'axios'

/** Turns any thrown error into a message we can show the user */
export function getErrorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (isAxiosError(error)) {
    const data = error.response?.data as { message?: string } | undefined
    if (data?.message) return data.message
    if (error.code === 'ERR_NETWORK') return 'Cannot reach the server. Check that the backend is running.'
    return error.message || fallback
  }
  if (error instanceof Error) return error.message
  return fallback
}
