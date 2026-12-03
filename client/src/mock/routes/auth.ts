import type { Gender, Me, Patient } from '@/types'
import { uid } from '@/utils/id'
import { base64UrlDecode, hashPassword, signToken } from '../auth'
import type { Db, StoredUser } from '../db'
import { audit, nextCode, notifyRole, publicUser, requireFields } from '../helpers'
import { api, ApiError, type Ctx } from '../router'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function validatePassword(password: string): void {
  if (!password || password.length < 8) throw new ApiError(400, 'Password must be at least 8 characters.')
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) throw new ApiError(400, 'Password must contain letters and numbers.')
}

function buildMe(db: Db, user: StoredUser): Me {
  const patient = db.patients.find((p) => p.userId === user.id)
  const doctor = db.doctors.find((d) => d.userId === user.id)
  return {
    user: publicUser(user),
    patient: patient ? { ...patient } : undefined,
    doctor: doctor ? { ...doctor, department: db.departments.find((x) => x.id === doctor.departmentId) } : undefined,
  }
}

function createPatientAccount(
  ctx: Ctx,
  data: { name: string; email: string; phone?: string; password?: string; gender?: Gender; dob?: string; provider?: 'local' | 'google'; avatar?: string },
): { user: StoredUser; patient: Patient } {
  const now = new Date().toISOString()
  const user: StoredUser = {
    id: uid('u_'),
    name: data.name.trim(),
    email: data.email.trim().toLowerCase(),
    phone: data.phone?.trim() ?? '',
    role: 'patient',
    avatar: data.avatar,
    isActive: true,
    provider: data.provider ?? 'local',
    createdAt: now,
    lastLoginAt: now,
    passwordHash: data.password ? hashPassword(data.password) : '',
  }
  const patient: Patient = {
    id: uid('p_'),
    userId: user.id,
    code: nextCode(ctx.db, 'PAT'),
    gender: data.gender ?? 'other',
    dob: data.dob ?? '',
    bloodGroup: '',
    address: '',
    emergencyContact: { name: '', phone: '', relation: '' },
    allergies: [],
    chronicConditions: [],
    createdAt: now,
  }
  ctx.db.users.push(user)
  ctx.db.patients.push(patient)
  return { user, patient }
}

/** Reads the payload of a Google ID token (the real backend also verifies its signature) */
function decodeGoogleCredential(credential: string): { email: string; name: string; picture?: string } {
  if (credential === 'demo-google') {
    return { email: 'meera.k.google@gmail.demo', name: 'Meera Kulkarni' }
  }
  try {
    const payload = JSON.parse(base64UrlDecode(credential.split('.')[1])) as { email?: string; name?: string; picture?: string }
    if (!payload.email) throw new Error('no email')
    return { email: payload.email, name: payload.name ?? payload.email.split('@')[0], picture: payload.picture }
  } catch {
    throw new ApiError(401, 'Google sign-in failed. Please try again.')
  }
}

export function registerAuthRoutes(): void {
  api.post('/auth/login', (ctx) => {
    const { email, password } = ctx.body as { email?: string; password?: string }
    if (!email || !password) throw new ApiError(400, 'Enter your email and password.')
    const user = ctx.db.users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase())
    if (user && !user.passwordHash && user.provider === 'google') {
      throw new ApiError(401, 'This account uses Google sign-in. Use "Continue with Google".')
    }
    if (!user || user.passwordHash !== hashPassword(password)) throw new ApiError(401, 'Incorrect email or password.')
    if (!user.isActive) throw new ApiError(403, 'Your account is deactivated. Please contact the clinic.')
    user.lastLoginAt = new Date().toISOString()
    ctx.user = user
    audit(ctx, 'Logged in', 'Auth', 'Signed in with email and password', user.id)
    return { token: signToken(user), user: publicUser(user) }
  }, { public: true })

  api.post('/auth/register', (ctx) => {
    const body = ctx.body as { name: string; email: string; phone: string; password: string; gender: Gender; dob: string }
    requireFields(body, ['name', 'email', 'phone', 'password'])
    if (!EMAIL_RE.test(body.email)) throw new ApiError(400, 'Enter a valid email address.')
    validatePassword(body.password)
    if (ctx.db.users.some((u) => u.email.toLowerCase() === body.email.trim().toLowerCase())) {
      throw new ApiError(409, 'An account with this email already exists. Try logging in.')
    }
    const { user, patient } = createPatientAccount(ctx, { ...body, provider: 'local' })
    ctx.user = user
    audit(ctx, 'Registered', 'User', `New patient account ${patient.code}`, user.id)
    notifyRole(ctx, 'admin', 'system', 'New patient registered', `${user.name} created an account (${patient.code}).`, '/admin/users')
    return { token: signToken(user), user: publicUser(user) }
  }, { public: true })

  api.post('/auth/google', (ctx) => {
    const { credential } = ctx.body as { credential?: string }
    if (!credential) throw new ApiError(400, 'Missing Google credential.')
    const g = decodeGoogleCredential(credential)
    let user = ctx.db.users.find((u) => u.email.toLowerCase() === g.email.toLowerCase())
    if (!user) {
      user = createPatientAccount(ctx, { name: g.name, email: g.email, provider: 'google', avatar: g.picture }).user
      ctx.user = user
      audit(ctx, 'Registered', 'User', 'New patient account via Google', user.id)
      notifyRole(ctx, 'admin', 'system', 'New patient registered', `${user.name} signed up with Google.`, '/admin/users')
    }
    if (!user.isActive) throw new ApiError(403, 'Your account is deactivated. Please contact the clinic.')
    user.lastLoginAt = new Date().toISOString()
    if (g.picture && !user.avatar) user.avatar = g.picture
    ctx.user = user
    audit(ctx, 'Logged in', 'Auth', 'Signed in with Google', user.id)
    return { token: signToken(user), user: publicUser(user) }
  }, { public: true })

  api.get('/auth/me', (ctx) => buildMe(ctx.db, ctx.me()))

  api.patch('/auth/me', (ctx) => {
    const user = ctx.me()
    const body = ctx.body as { name?: string; phone?: string; avatar?: string; patient?: Partial<Patient>; doctor?: { bio?: string; languages?: string[] } }
    if (body.name !== undefined) {
      if (!body.name.trim()) throw new ApiError(400, 'Name cannot be empty.')
      user.name = body.name.trim()
    }
    if (body.phone !== undefined) user.phone = body.phone.trim()
    if (body.avatar !== undefined) user.avatar = body.avatar || undefined
    if (body.patient && user.role === 'patient') {
      const p = ctx.db.patients.find((x) => x.userId === user.id)
      if (p) {
        const allowed: (keyof Patient)[] = ['gender', 'dob', 'bloodGroup', 'address', 'emergencyContact', 'allergies', 'chronicConditions', 'heightCm']
        for (const key of allowed) {
          if (body.patient[key] !== undefined) (p as unknown as Record<string, unknown>)[key] = body.patient[key]
        }
      }
    }
    if (body.doctor && user.role === 'doctor') {
      const d = ctx.db.doctors.find((x) => x.userId === user.id)
      if (d) {
        if (body.doctor.bio !== undefined) d.bio = body.doctor.bio
        if (body.doctor.languages) d.languages = body.doctor.languages
      }
    }
    audit(ctx, 'Updated profile', 'User', 'Changed profile details', user.id)
    return buildMe(ctx.db, user)
  })

  api.post('/auth/change-password', (ctx) => {
    const user = ctx.me()
    const { currentPassword, newPassword } = ctx.body as { currentPassword: string; newPassword: string }
    if (user.passwordHash && user.passwordHash !== hashPassword(currentPassword ?? '')) {
      throw new ApiError(400, 'Your current password is incorrect.')
    }
    validatePassword(newPassword)
    user.passwordHash = hashPassword(newPassword)
    audit(ctx, 'Changed password', 'User', 'Password updated', user.id)
    return { message: 'Password changed.' }
  })

  api.post('/auth/forgot-password', (ctx) => {
    const { email } = ctx.body as { email?: string }
    if (!email || !EMAIL_RE.test(email)) throw new ApiError(400, 'Enter a valid email address.')
    const user = ctx.db.users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase())
    const message = 'If an account exists for this email, a reset link has been sent.'
    if (!user) return { message }
    // The real server emails this token with Nodemailer. The mock returns it so the demo can continue.
    const token = btoa(JSON.stringify({ email: user.email, exp: Date.now() + 30 * 60 * 1000 }))
    return { message, demoResetToken: token }
  }, { public: true })

  api.post('/auth/reset-password', (ctx) => {
    const { token, password } = ctx.body as { token?: string; password?: string }
    let data: { email: string; exp: number }
    try {
      data = JSON.parse(atob(token ?? ''))
    } catch {
      throw new ApiError(400, 'This reset link is invalid.')
    }
    if (data.exp < Date.now()) throw new ApiError(400, 'This reset link has expired. Request a new one.')
    validatePassword(password ?? '')
    const user = ctx.db.users.find((u) => u.email === data.email)
    if (!user) throw new ApiError(400, 'This reset link is invalid.')
    user.passwordHash = hashPassword(password!)
    ctx.user = user
    audit(ctx, 'Reset password', 'User', 'Password reset with email link', user.id)
    return { message: 'Password updated. You can log in now.' }
  }, { public: true })

  api.post('/auth/logout', (ctx) => {
    audit(ctx, 'Logged out', 'Auth', 'Signed out', ctx.me().id)
    return { ok: true }
  })
}
