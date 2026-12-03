/** An error with an HTTP status. Throw it anywhere; the error middleware turns it into JSON. */
export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export const badRequest = (msg: string) => new ApiError(400, msg)
export const notFound = (what: string) => new ApiError(404, `${what} not found.`)
export const forbidden = (msg = 'You do not have permission to do this.') => new ApiError(403, msg)
export const conflict = (msg: string) => new ApiError(409, msg)

export function requireFields(body: Record<string, unknown>, fields: string[]): void {
  const missing = fields.filter((f) => body[f] === undefined || body[f] === null || String(body[f]).trim() === '')
  if (missing.length) throw badRequest(`Please fill in: ${missing.join(', ')}.`)
}
