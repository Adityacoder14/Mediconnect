/**
 * Reads settings from the .env file (copy .env.example to .env).
 * Every other file imports `config` from here instead of reading process.env.
 */
import 'dotenv/config'

// All "today" calculations (queue, check-in, dashboards) use the clinic's time zone,
// even when the server runs in a UTC data centre (Render, Docker).
process.env.TZ = process.env.CLINIC_TIMEZONE || 'Asia/Kolkata'

const isProd = process.env.NODE_ENV === 'production'

function list(value: string | undefined, fallback: string[]): string[] {
  if (!value) return fallback
  return value
    .split(',')
    .map((s) => s.trim().replace(/\/$/, ''))
    .filter(Boolean)
}

const jwtSecret = process.env.JWT_SECRET || ''
if (isProd && jwtSecret.length < 32) {
  throw new Error('JWT_SECRET must be set to a long random string (32+ characters) in production.')
}

export const config = {
  isProd,
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/mediconnect',
  jwtSecret: jwtSecret || 'dev-only-secret-change-me-in-production-please-0123456789',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  /** Frontend URLs allowed to call the API (CORS) and used in reset-password emails */
  clientUrls: list(process.env.CLIENT_URL, ['http://localhost:5173', 'http://127.0.0.1:5173']),
  googleClientId: process.env.GOOGLE_CLIENT_ID || '',
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
    apiKey: process.env.CLOUDINARY_API_KEY || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET || '',
    folder: process.env.CLOUDINARY_FOLDER || 'mediconnect',
  },
  aiServiceUrl: (process.env.AI_SERVICE_URL || 'http://127.0.0.1:8000').replace(/\/$/, ''),
  /** Public address of this server, used to build links to locally stored uploads */
  publicUrl: (process.env.SERVER_PUBLIC_URL || '').replace(/\/$/, ''),
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT) || 587,
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.MAIL_FROM || 'MediConnect <no-reply@mediconnect.local>',
  },
  /** Lets an admin reload the demo data from Settings (turn off for a real clinic) */
  allowDemoReset: (process.env.ALLOW_DEMO_RESET ?? 'true') === 'true',
  timezone: process.env.TZ,
}

export const cloudinaryEnabled = Boolean(config.cloudinary.cloudName && config.cloudinary.apiKey && config.cloudinary.apiSecret)
export const smtpEnabled = Boolean(config.smtp.host && config.smtp.user)
