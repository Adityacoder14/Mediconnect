import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import * as c from '../controllers/auth.controller.js'
import { requireAuth } from '../middleware/auth.js'

/**
 * Slows down password guessing: max 20 FAILED attempts per 15 minutes per IP.
 * Successful logins are not counted, so switching between demo accounts is never blocked.
 */
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'Too many attempts. Please wait a few minutes and try again.' },
})

const r = Router()
r.post('/login', authLimiter, c.login)
r.post('/register', authLimiter, c.register)
r.post('/google', authLimiter, c.google)
r.post('/forgot-password', authLimiter, c.forgotPassword)
r.post('/reset-password', authLimiter, c.resetPassword)
r.get('/me', requireAuth(), c.getMe)
r.patch('/me', requireAuth(), c.updateMe)
r.post('/change-password', requireAuth(), c.changePassword)
r.post('/logout', requireAuth(), c.logout)
export default r
