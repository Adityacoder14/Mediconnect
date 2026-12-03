/**
 * The Express application: security headers, CORS, JSON parsing, logging, routes and error handling.
 * server.ts starts it; tests could import it without opening a port.
 */
import compression from 'compression'
import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import mongoose from 'mongoose'
import morgan from 'morgan'
import { config } from './config/env.js'
import { errorHandler, notFoundHandler } from './middleware/error.js'
import { loadUser } from './middleware/auth.js'
import appointmentRoutes from './routes/appointment.routes.js'
import authRoutes from './routes/auth.routes.js'
import clinicalRoutes from './routes/clinical.routes.js'
import labBillingRoutes from './routes/labBilling.routes.js'
import miscRoutes from './routes/misc.routes.js'
import peopleRoutes from './routes/people.routes.js'
import { UPLOAD_DIR } from './services/storage.js'

export const app = express()

app.set('trust proxy', 1) // Render / Docker sit behind a proxy: needed for correct IPs and https links
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }))
app.use(
  cors({
    origin: (origin, cb) => {
      // Allow tools without an Origin header (Postman, curl) and the configured frontend URLs
      if (!origin || config.clientUrls.includes(origin.replace(/\/$/, ''))) return cb(null, true)
      cb(new Error(`Origin ${origin} is not allowed. Add it to CLIENT_URL in server/.env.`))
    },
    credentials: true,
  }),
)
app.use(compression())
app.use(express.json({ limit: '2mb' }))
app.use(morgan(config.isProd ? 'tiny' : 'dev'))

// Locally stored uploads (only used when Cloudinary is not configured)
app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '7d' }))

app.get('/', (_req, res) => {
  res.json({ name: 'MediConnect API', docs: 'See docs/API.md', health: '/api/health' })
})

app.get('/api/health', (_req, res) => {
  const dbOk = mongoose.connection.readyState === 1
  res.status(dbOk ? 200 : 503).json({ status: dbOk ? 'ok' : 'database-disconnected', time: new Date().toISOString() })
})

// Every /api route: first read the JWT (if any), then the route files
app.use('/api', loadUser)
app.use('/api/auth', authRoutes)
app.use('/api', peopleRoutes, appointmentRoutes, clinicalRoutes, labBillingRoutes, miscRoutes)

app.use(notFoundHandler)
app.use(errorHandler)
