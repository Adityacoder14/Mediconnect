/**
 * Sign-up, login (email + password or Google), profile and password management.
 */
import bcrypt from 'bcryptjs'
import type { Request, Response } from 'express'
import { OAuth2Client } from 'google-auth-library'
import jwt from 'jsonwebtoken'
import { config } from '../config/env.js'
import { me, signToken } from '../middleware/auth.js'
import { Department, Doctor, Patient, User, out } from '../models/index.js'
import type { UserFields } from '../models/User.js'
import { audit, nextCode, notifyRole } from '../services/activity.js'
import { mailEnabled, sendResetEmail } from '../services/mail.js'
import type { Department as DepartmentT, Doctor as DoctorT, Gender, Me, Patient as PatientT, User as UserT } from '../shared/types.js'
import { ApiError, requireFields } from '../utils/ApiError.js'

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const BCRYPT_ROUNDS = 10
const googleClient = config.googleClientId ? new OAuth2Client(config.googleClientId) : null

export function validatePassword(password: string): void {
  if (!password || password.length < 8) throw new ApiError(400, 'Password must be at least 8 characters.')
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) throw new ApiError(400, 'Password must contain letters and numbers.')
}

export const hashPassword = (password: string) => bcrypt.hash(password, BCRYPT_ROUNDS)

/** Removes private fields before a user object is sent to the browser */
export function publicUser(u: UserFields | (UserT & { passwordHash?: string; passwordVersion?: number })): UserT {
  const { passwordHash: _h, passwordVersion: _v, ...rest } = u as UserFields
  return rest as UserT
}

async function buildMe(userId: string): Promise<Me> {
  const [user, patient, doctor] = await Promise.all([
    User.findById(userId).lean(),
    Patient.findOne({ userId }).lean(),
    Doctor.findOne({ userId }).lean(),
  ])
  if (!user) throw new ApiError(404, 'User not found.')
  let doctorOut: DoctorT | undefined
  if (doctor) {
    const dept = await Department.findById(doctor.departmentId).lean()
    doctorOut = { ...out<DoctorT>(doctor), department: dept ? out<DepartmentT>(dept) : undefined }
  }
  return { user: publicUser(out<UserFields>(user)), patient: patient ? out<PatientT>(patient) : undefined, doctor: doctorOut }
}

async function createPatientAccount(data: {
  name: string
  email: string
  phone?: string
  password?: string
  gender?: Gender
  dob?: string
  provider?: 'local' | 'google'
  avatar?: string
}) {
  const now = new Date().toISOString()
  const user = await User.create({
    name: data.name.trim(),
    email: data.email.trim().toLowerCase(),
    phone: data.phone?.trim() ?? '',
    role: 'patient',
    avatar: data.avatar,
    provider: data.provider ?? 'local',
    createdAt: now,
    lastLoginAt: now,
    passwordHash: data.password ? await hashPassword(data.password) : '',
  })
  const patient = await Patient.create({
    userId: user._id,
    code: await nextCode('PAT'),
    gender: data.gender ?? 'other',
    dob: data.dob ?? '',
    createdAt: now,
  })
  return { user: out<UserFields>(user), patient: out<PatientT>(patient) }
}

/** Checks the Google ID token's signature with Google, then reads the email and name */
async function verifyGoogleCredential(credential: string): Promise<{ email: string; name: string; picture?: string }> {
  if (!googleClient) {
    // Without GOOGLE_CLIENT_ID the frontend shows a demo button that sends "demo-google"
    if (credential === 'demo-google') return { email: 'meera.k.google@gmail.demo', name: 'Meera Kulkarni' }
    throw new ApiError(400, 'Google sign-in is not configured on the server. Set GOOGLE_CLIENT_ID in server/.env.')
  }
  try {
    const ticket = await googleClient.verifyIdToken({ idToken: credential, audience: config.googleClientId })
    const payload = ticket.getPayload()
    if (!payload?.email || payload.email_verified === false) throw new Error('no verified email')
    return { email: payload.email, name: payload.name ?? payload.email.split('@')[0], picture: payload.picture }
  } catch {
    throw new ApiError(401, 'Google sign-in failed. Please try again.')
  }
}

// ---------------------------------------------------------------------------

export async function login(req: Request, res: Response) {
  const { email, password } = req.body as { email?: string; password?: string }
  if (!email || !password) throw new ApiError(400, 'Enter your email and password.')
  const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+passwordHash')
  if (user && !user.passwordHash && user.provider === 'google') {
    throw new ApiError(401, 'This account uses Google sign-in. Use "Continue with Google".')
  }
  if (!user || !user.passwordHash || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new ApiError(401, 'Incorrect email or password.')
  }
  if (!user.isActive) throw new ApiError(403, 'Your account is deactivated. Please contact the clinic.')
  user.lastLoginAt = new Date().toISOString()
  await user.save()
  const u = publicUser(out<UserFields>(user))
  req.user = { ...u } as typeof req.user
  await audit(req, 'Logged in', 'Auth', 'Signed in with email and password', u.id)
  res.json({ token: signToken(u), user: u })
}

export async function register(req: Request, res: Response) {
  const body = req.body as { name: string; email: string; phone: string; password: string; gender: Gender; dob: string }
  requireFields(body, ['name', 'email', 'phone', 'password'])
  if (!EMAIL_RE.test(body.email)) throw new ApiError(400, 'Enter a valid email address.')
  validatePassword(body.password)
  if (await User.exists({ email: body.email.trim().toLowerCase() })) {
    throw new ApiError(409, 'An account with this email already exists. Try logging in.')
  }
  const { user, patient } = await createPatientAccount({ ...body, provider: 'local' })
  const u = publicUser(user)
  req.user = { ...u } as typeof req.user
  await Promise.all([
    audit(req, 'Registered', 'User', `New patient account ${patient.code}`, u.id),
    notifyRole('admin', 'system', 'New patient registered', `${u.name} created an account (${patient.code}).`, '/admin/users'),
  ])
  res.status(201).json({ token: signToken(u), user: u })
}

export async function google(req: Request, res: Response) {
  const { credential } = req.body as { credential?: string }
  if (!credential) throw new ApiError(400, 'Missing Google credential.')
  const g = await verifyGoogleCredential(credential)
  let user = await User.findOne({ email: g.email.toLowerCase() })
  if (!user) {
    const created = await createPatientAccount({ name: g.name, email: g.email, provider: 'google', avatar: g.picture })
    req.user = { ...publicUser(created.user) } as typeof req.user
    await Promise.all([
      audit(req, 'Registered', 'User', 'New patient account via Google', created.user.id),
      notifyRole('admin', 'system', 'New patient registered', `${created.user.name} signed up with Google.`, '/admin/users'),
    ])
    user = await User.findById(created.user.id)
  }
  if (!user) throw new ApiError(500, 'Could not create the account.')
  if (!user.isActive) throw new ApiError(403, 'Your account is deactivated. Please contact the clinic.')
  user.lastLoginAt = new Date().toISOString()
  if (g.picture && !user.avatar) user.avatar = g.picture
  await user.save()
  const u = publicUser(out<UserFields>(user))
  req.user = { ...u } as typeof req.user
  await audit(req, 'Logged in', 'Auth', 'Signed in with Google', u.id)
  res.json({ token: signToken(u), user: u })
}

export async function getMe(req: Request, res: Response) {
  res.json(await buildMe(me(req).id))
}

export async function updateMe(req: Request, res: Response) {
  const current = me(req)
  const body = req.body as { name?: string; phone?: string; avatar?: string; patient?: Partial<PatientT>; doctor?: { bio?: string; languages?: string[] } }
  const user = await User.findById(current.id)
  if (!user) throw new ApiError(404, 'User not found.')
  if (body.name !== undefined) {
    if (!body.name.trim()) throw new ApiError(400, 'Name cannot be empty.')
    user.name = body.name.trim()
  }
  if (body.phone !== undefined) user.phone = body.phone.trim()
  if (body.avatar !== undefined) user.avatar = body.avatar || undefined
  await user.save()

  if (body.patient && user.role === 'patient') {
    const allowed = ['gender', 'dob', 'bloodGroup', 'address', 'emergencyContact', 'allergies', 'chronicConditions', 'heightCm'] as const
    const update: Record<string, unknown> = {}
    for (const key of allowed) if (body.patient[key] !== undefined) update[key] = body.patient[key]
    if (Object.keys(update).length) await Patient.updateOne({ userId: user._id }, { $set: update }, { runValidators: true })
  }
  if (body.doctor && user.role === 'doctor') {
    const update: Record<string, unknown> = {}
    if (body.doctor.bio !== undefined) update.bio = body.doctor.bio
    if (body.doctor.languages) update.languages = body.doctor.languages
    if (Object.keys(update).length) await Doctor.updateOne({ userId: user._id }, { $set: update })
  }
  await audit(req, 'Updated profile', 'User', 'Changed profile details', user._id)
  res.json(await buildMe(user._id))
}

export async function changePassword(req: Request, res: Response) {
  const { currentPassword, newPassword } = req.body as { currentPassword?: string; newPassword?: string }
  const user = await User.findById(me(req).id).select('+passwordHash')
  if (!user) throw new ApiError(404, 'User not found.')
  if (user.passwordHash && !(await bcrypt.compare(currentPassword ?? '', user.passwordHash))) {
    throw new ApiError(400, 'Your current password is incorrect.')
  }
  validatePassword(newPassword ?? '')
  user.passwordHash = await hashPassword(newPassword!)
  user.passwordVersion = (user.passwordVersion ?? 0) + 1
  await user.save()
  await audit(req, 'Changed password', 'User', 'Password updated', user._id)
  res.json({ message: 'Password changed.' })
}

interface ResetPayload {
  sub: string
  purpose: 'reset'
  v: number
}

export async function forgotPassword(req: Request, res: Response) {
  const { email } = req.body as { email?: string }
  if (!email || !EMAIL_RE.test(email)) throw new ApiError(400, 'Enter a valid email address.')
  const user = await User.findOne({ email: email.trim().toLowerCase() })
  const message = 'If an account exists for this email, a reset link has been sent.'
  if (!user) return res.json({ message })
  // The token contains the password version, so it stops working once the password is changed
  const token = jwt.sign({ sub: user._id, purpose: 'reset', v: user.passwordVersion ?? 0 } satisfies ResetPayload, config.jwtSecret, { expiresIn: '30m' })
  if (mailEnabled()) {
    const link = `${config.clientUrls[0]}/reset-password?token=${encodeURIComponent(token)}`
    try {
      await sendResetEmail(user.email, user.name, link)
    } catch (err) {
      console.error('Reset email failed:', err)
      throw new ApiError(502, 'The reset email could not be sent. Please try again later.')
    }
    return res.json({ message })
  }
  // No SMTP configured (development / demo): hand the token back so the flow can be shown
  res.json({ message, demoResetToken: token })
}

export async function resetPassword(req: Request, res: Response) {
  const { token, password } = req.body as { token?: string; password?: string }
  let data: ResetPayload
  try {
    data = jwt.verify(token ?? '', config.jwtSecret) as ResetPayload
    if (data.purpose !== 'reset') throw new Error('wrong purpose')
  } catch (err) {
    const expired = err instanceof jwt.TokenExpiredError
    throw new ApiError(400, expired ? 'This reset link has expired. Request a new one.' : 'This reset link is invalid.')
  }
  validatePassword(password ?? '')
  const user = await User.findById(data.sub)
  if (!user || (user.passwordVersion ?? 0) !== data.v) throw new ApiError(400, 'This reset link was already used. Request a new one.')
  user.passwordHash = await hashPassword(password!)
  user.passwordVersion = (user.passwordVersion ?? 0) + 1
  await user.save()
  req.user = { ...publicUser(out<UserFields>(user)) } as typeof req.user
  await audit(req, 'Reset password', 'User', 'Password reset with email link', user._id)
  res.json({ message: 'Password updated. You can log in now.' })
}

export async function logout(req: Request, res: Response) {
  await audit(req, 'Logged out', 'Auth', 'Signed out', me(req).id)
  res.json({ ok: true })
}
