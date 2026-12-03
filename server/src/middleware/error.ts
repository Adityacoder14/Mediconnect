/**
 * Turns every error into the JSON shape the frontend expects: { message: "..." }
 */
import type { NextFunction, Request, Response } from 'express'
import mongoose from 'mongoose'
import multer from 'multer'
import { ApiError } from '../utils/ApiError.js'

export function notFoundHandler(req: Request, _res: Response, next: NextFunction): void {
  next(new ApiError(404, `No API route for ${req.method} ${req.originalUrl}`))
}

// Express recognises error handlers by their 4 arguments, so `_next` must stay.
export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction): void {
  let status = 500
  let message = 'Something went wrong on the server. Please try again.'

  if (err instanceof ApiError) {
    status = err.status
    message = err.message
  } else if (err instanceof mongoose.Error.ValidationError) {
    status = 400
    message = Object.values(err.errors)
      .map((e) => e.message)
      .join(' ')
  } else if (err instanceof mongoose.Error.CastError) {
    status = 400
    message = `Invalid value for ${err.path}.`
  } else if (err instanceof multer.MulterError) {
    status = 400
    message = err.code === 'LIMIT_FILE_SIZE' ? 'Files must be smaller than 8 MB.' : err.message
  } else if (typeof err === 'object' && err && (err as { code?: number }).code === 11000) {
    status = 409
    const key = Object.keys((err as { keyPattern?: Record<string, unknown> }).keyPattern ?? {})[0]
    message = key === 'slotKey' ? 'That slot was just taken. Please pick another time.' : `This ${key ?? 'value'} is already in use.`
  } else if (err instanceof SyntaxError && 'body' in err) {
    status = 400
    message = 'The request body is not valid JSON.'
  }

  if (status >= 500) console.error(`💥 ${req.method} ${req.originalUrl}\n`, err)
  res.status(status).json({ message })
}
