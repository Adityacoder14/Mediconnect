/**
 * Notifications, analytics dashboards (MongoDB aggregation), audit log, clinic settings,
 * file uploads (Cloudinary), the two AI modules and system status.
 */
import { addDays, format, parseISO, startOfMonth, subMonths } from 'date-fns'
import type { Request, Response } from 'express'
import mongoose from 'mongoose'
import { analyzeSymptoms } from '../ai-fallback/symptomEngine.js'
import { config } from '../config/env.js'
import { me } from '../middleware/auth.js'
import {
  Appointment,
  AuditLog,
  Department,
  Doctor,
  Invoice,
  LabOrder,
  LabTest,
  Notification,
  Patient,
  Prescription,
  Settings,
  SymptomCheck,
  User,
  out,
  outAll,
} from '../models/index.js'
import { aiHealth, aiOcr, aiPredict, AiServiceError } from '../services/aiClient.js'
import { audit } from '../services/activity.js'
import { averageRating, sumInvoices } from '../services/stats.js'
import { mailEnabled } from '../services/mail.js'
import { myDoctor, myPatient, usersById } from '../services/populate.js'
import { storageMode, storeFile } from '../services/storage.js'
import { connectedClients, emitAll } from '../socket/index.js'
import type {
  AdminOverview,
  AppNotification,
  AppointmentStatus,
  AuditLog as AuditLogT,
  ClinicSettings,
  DoctorOverview,
  LabOrderStatus,
  LabOverview,
  ReceptionOverview,
  SymptomCheckInput,
  SymptomCheckResult,
} from '../shared/types.js'
import { ApiError } from '../utils/ApiError.js'
import { todayStr } from '../utils/format.js'

const q = (req: Request, key: string) => (typeof req.query[key] === 'string' ? (req.query[key] as string) : '')
const day = (d: Date) => format(d, 'yyyy-MM-dd')
const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

// =========================== Notifications ===========================

export async function listNotifications(req: Request, res: Response) {
  const docs = await Notification.find({ userId: me(req).id }).sort({ createdAt: -1 }).limit(100).lean()
  res.json(outAll<AppNotification>(docs))
}

export async function markAllRead(req: Request, res: Response) {
  await Notification.updateMany({ userId: me(req).id, read: false }, { $set: { read: true } })
  res.json({ ok: true })
}

export async function markRead(req: Request, res: Response) {
  const n = await Notification.findOneAndUpdate({ _id: req.params.id, userId: me(req).id }, { $set: { read: true } }, { returnDocument: 'after' }).lean()
  if (!n) throw new ApiError(404, 'Notification not found.')
  res.json(out<AppNotification>(n))
}

export async function deleteNotification(req: Request, res: Response) {
  await Notification.deleteOne({ _id: req.params.id, userId: me(req).id })
  res.json({ ok: true })
}

// =========================== Analytics ===========================

/** Sum of paid invoice totals with paidAt between two days (inclusive) */
function revenueBetween(from: string, to: string): Promise<number> {
  return sumInvoices({ status: 'paid', paidAt: { $gte: from, $lte: `${to}~` } })
}

/**
 * Admin dashboard numbers.
 * The heavy lifting happens inside MongoDB with aggregation pipelines ($match -> $group -> $sort),
 * so only small summaries travel to Node.js. Only portable stages/operators are used
 * ($match, $group with $sum, $sort, $limit), so it runs on MongoDB Atlas, local MongoDB and Docker.
 */
export async function adminAnalytics(_req: Request, res: Response) {
  const now = new Date()
  const today = todayStr()
  const monthStart = day(startOfMonth(now))
  const since30 = day(addDays(now, -30))
  const since90 = day(addDays(now, -90))
  const trendStart = day(addDays(now, -29))

  const [
    patients,
    doctors,
    staff,
    appointmentsToday,
    appointmentsMonth,
    revenueMonth,
    revenueToday,
    pendingLab,
    unpaid,
    ratingAgg,
    trendAgg,
    loadAgg,
    statusAgg,
    doctorAgg,
    paidRecent,
    recentActivity,
  ] = await Promise.all([
    Patient.countDocuments(),
    Doctor.countDocuments(),
    User.countDocuments({ role: { $in: ['receptionist', 'lab', 'admin'] } }),
    Appointment.countDocuments({ date: today, status: { $ne: 'cancelled' } }),
    Appointment.countDocuments({ date: { $gte: monthStart, $lte: today } }),
    revenueBetween(monthStart, today),
    revenueBetween(today, today),
    LabOrder.countDocuments({ status: { $in: ['ordered', 'sample_collected', 'processing'] } }),
    Promise.all([Invoice.countDocuments({ status: 'unpaid' }), sumInvoices({ status: 'unpaid' })]),
    averageRating(),
    // Appointments per day and status for the last 30 days
    Appointment.aggregate<{ _id: { date: string; status: AppointmentStatus }; count: number }>([
      { $match: { date: { $gte: trendStart, $lte: today } } },
      { $group: { _id: { date: '$date', status: '$status' }, count: { $sum: 1 } } },
    ]),
    // Appointments per doctor in the last 90 days (turned into departments below)
    Appointment.aggregate<{ _id: string; count: number }>([
      { $match: { date: { $gte: since90, $lte: today } } },
      { $group: { _id: '$doctorId', count: { $sum: 1 } } },
    ]),
    Appointment.aggregate<{ _id: AppointmentStatus; count: number }>([
      { $match: { date: { $gte: since30, $lte: today } } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    // Busiest doctors in the last 30 days
    Appointment.aggregate<{ _id: string; appointments: number }>([
      { $match: { date: { $gte: since30, $lte: today } } },
      { $group: { _id: '$doctorId', appointments: { $sum: 1 } } },
      { $sort: { appointments: -1 } },
      { $limit: 6 },
    ]),
    Invoice.find({ status: 'paid', paidAt: { $gte: since30 }, appointmentId: { $exists: true } }).select('appointmentId total').lean(),
    AuditLog.find().sort({ createdAt: -1 }).limit(8).lean(),
  ])

  // 30-day trend with every day present (days without bookings show 0)
  const trend = new Map<string, { booked: number; completed: number; cancelled: number }>()
  for (const t of trendAgg) {
    const row = trend.get(t._id.date) ?? { booked: 0, completed: 0, cancelled: 0 }
    row.booked += t.count
    if (t._id.status === 'completed') row.completed += t.count
    if (t._id.status === 'cancelled' || t._id.status === 'no_show') row.cancelled += t.count
    trend.set(t._id.date, row)
  }
  const appointmentsTrend: AdminOverview['appointmentsTrend'] = []
  for (let i = 29; i >= 0; i--) {
    const d = day(addDays(now, -i))
    appointmentsTrend.push({ date: d, ...(trend.get(d) ?? { booked: 0, completed: 0, cancelled: 0 }) })
  }

  const revenueByMonth: AdminOverview['revenueByMonth'] = await Promise.all(
    [4, 3, 2, 1, 0].map(async (i) => {
      const start = startOfMonth(subMonths(now, i))
      const end = addDays(startOfMonth(subMonths(now, i - 1)), -1)
      return { month: format(start, 'MMM'), revenue: await revenueBetween(day(start), day(end)) }
    }),
  )

  // Department names for the doctors that appear above
  const doctorIds = [...new Set([...loadAgg.map((a) => a._id), ...doctorAgg.map((a) => a._id)])]
  const docList = await Doctor.find({ _id: { $in: doctorIds } }).lean()
  const [docUsers, depts] = await Promise.all([
    usersById(docList.map((d) => d.userId)),
    Department.find({ _id: { $in: docList.map((d) => d.departmentId) } }).select('name').lean(),
  ])
  const docById = new Map(docList.map((d) => [d._id, d]))
  const deptName = new Map(depts.map((d) => [d._id, d.name]))
  const deptCounts = new Map<string, number>()
  for (const a of loadAgg) {
    const name = deptName.get(docById.get(a._id)?.departmentId ?? '') ?? 'Other'
    deptCounts.set(name, (deptCounts.get(name) ?? 0) + a.count)
  }

  // Revenue per doctor = paid invoices of their appointments
  const apptIds = paidRecent.map((i) => i.appointmentId).filter((x): x is string => Boolean(x))
  const apptDocs = await Appointment.find({ _id: { $in: apptIds } }).select('_id doctorId').lean<{ _id: string; doctorId: string }[]>()
  const apptDoctor = new Map(apptDocs.map((a) => [a._id, a.doctorId]))
  const revenueByDoctor = new Map<string, number>()
  for (const inv of paidRecent) {
    const d = apptDoctor.get(inv.appointmentId!)
    if (d) revenueByDoctor.set(d, (revenueByDoctor.get(d) ?? 0) + inv.total)
  }

  const order: AppointmentStatus[] = ['completed', 'confirmed', 'checked_in', 'in_consultation', 'cancelled', 'no_show']

  const result: AdminOverview = {
    totals: {
      patients,
      doctors,
      staff,
      appointmentsToday,
      appointmentsMonth,
      revenueMonth,
      revenueToday,
      pendingLab,
      unpaidInvoices: unpaid[0],
      unpaidAmount: unpaid[1],
      avgRating: ratingAgg.avg,
    },
    appointmentsTrend,
    revenueByMonth,
    departmentLoad: [...deptCounts.entries()].map(([department, count]) => ({ department, count })).sort((a, b) => b.count - a.count),
    statusBreakdown: order.map((status) => ({ status, count: statusAgg.find((s) => s._id === status)?.count ?? 0 })).filter((s) => s.count > 0),
    topDoctors: doctorAgg.map((a) => {
      const d = docById.get(a._id)
      return {
        doctorId: a._id,
        name: (d && docUsers.get(d.userId)?.name) ?? 'Doctor',
        specialization: d?.specialization ?? '',
        appointments: a.appointments,
        rating: d?.rating ?? 0,
        revenue: revenueByDoctor.get(a._id) ?? 0,
      }
    }),
    recentActivity: outAll<AuditLogT>(recentActivity),
  }
  res.json(result)
}

export async function doctorAnalytics(req: Request, res: Response) {
  const doctor = await myDoctor(req)
  const now = new Date()
  const today = todayStr()
  const weekStart = day(addDays(now, -6))
  const monthStart = day(startOfMonth(now))
  const [todays, weekAgg, seen, pendingLabResults, prescriptionsThisMonth] = await Promise.all([
    Appointment.find({ doctorId: doctor.id, date: today }).select('status').lean(),
    Appointment.aggregate<{ _id: string; count: number }>([
      { $match: { doctorId: doctor.id, status: 'completed', date: { $gte: weekStart, $lte: today } } },
      { $group: { _id: '$date', count: { $sum: 1 } } },
    ]),
    Appointment.distinct('patientId', { doctorId: doctor.id, status: 'completed' }),
    LabOrder.countDocuments({ doctorId: doctor.id, status: { $nin: ['completed', 'cancelled'] } }),
    Prescription.countDocuments({ doctorId: doctor.id, createdAt: { $gte: monthStart } }),
  ])
  const count = (s: AppointmentStatus) => todays.filter((a) => a.status === s).length
  const weekMap = new Map(weekAgg.map((w) => [w._id, w.count]))
  const result: DoctorOverview = {
    today: {
      total: todays.filter((a) => a.status !== 'cancelled').length,
      waiting: count('checked_in'),
      completed: count('completed'),
      remaining: count('confirmed'),
      inConsultation: count('in_consultation'),
    },
    weekTrend: [6, 5, 4, 3, 2, 1, 0].map((i) => {
      const d = addDays(now, -i)
      return { day: format(d, 'EEE'), count: weekMap.get(day(d)) ?? 0 }
    }),
    patientsSeen: seen.length,
    rating: doctor.rating,
    ratingCount: doctor.ratingCount,
    pendingLabResults,
    prescriptionsThisMonth,
  }
  res.json(result)
}

export async function receptionAnalytics(_req: Request, res: Response) {
  const today = todayStr()
  const [todays, revenueToday, unpaidInvoices, newPatientsToday] = await Promise.all([
    Appointment.find({ date: today }).select('status').lean(),
    revenueBetween(today, today),
    Invoice.countDocuments({ status: 'unpaid' }),
    Patient.countDocuments({ createdAt: { $regex: `^${today}` } }),
  ])
  const count = (...s: AppointmentStatus[]) => todays.filter((a) => s.includes(a.status as AppointmentStatus)).length
  const result: ReceptionOverview = {
    today: {
      total: todays.length,
      checkedIn: count('checked_in', 'in_consultation', 'completed'),
      waiting: count('checked_in'),
      completed: count('completed'),
      cancelled: count('cancelled'),
      noShow: count('no_show'),
    },
    revenueToday,
    unpaidInvoices,
    newPatientsToday,
  }
  res.json(result)
}

export async function labAnalytics(_req: Request, res: Response) {
  const now = new Date()
  const today = todayStr()
  const since30 = addDays(now, -30).toISOString()
  const since7 = addDays(now, -7).toISOString()
  const [statusAgg, urgentPending, completedToday, recentDone, catAgg] = await Promise.all([
    LabOrder.aggregate<{ _id: LabOrderStatus; count: number }>([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    LabOrder.countDocuments({ priority: 'urgent', status: { $in: ['ordered', 'sample_collected', 'processing'] } }),
    LabOrder.countDocuments({ status: 'completed', completedAt: { $regex: `^${today}` } }),
    LabOrder.find({ status: 'completed', completedAt: { $gte: since30 } }).select('orderedAt completedAt').lean(),
    LabOrder.aggregate<{ _id: string; count: number }>([
      { $match: { orderedAt: { $gte: since7 } } },
      { $group: { _id: '$testId', count: { $sum: 1 } } },
    ]),
  ])
  const byStatus = { ordered: 0, sample_collected: 0, processing: 0, completed: 0, cancelled: 0 } as Record<LabOrderStatus, number>
  for (const s of statusAgg) byStatus[s._id] = s.count
  const avgHours = recentDone.length
    ? recentDone.reduce((s, o) => s + (parseISO(o.completedAt!).getTime() - parseISO(o.orderedAt).getTime()) / 3_600_000, 0) / recentDone.length
    : 0
  // Tests per category in the last 7 days (test -> category)
  const tests = await LabTest.find({ _id: { $in: catAgg.map((c) => c._id) } }).select('category').lean()
  const categoryOf = new Map(tests.map((t) => [t._id, t.category]))
  const catCounts = new Map<string, number>()
  for (const c of catAgg) {
    const cat = categoryOf.get(c._id) ?? 'Other'
    catCounts.set(cat, (catCounts.get(cat) ?? 0) + c.count)
  }
  const byCategory = [...catCounts.entries()].map(([category, count]) => ({ category, count })).sort((a, b) => b.count - a.count)
  const result: LabOverview = { byStatus, urgentPending, completedToday, avgTurnaroundHours: Math.round(avgHours * 10) / 10, byCategory }
  res.json(result)
}

// =========================== Audit log ===========================

export async function listAuditLogs(req: Request, res: Response) {
  const filter: Record<string, unknown> = {}
  if (q(req, 'role')) filter.role = q(req, 'role')
  if (q(req, 'q')) {
    const re = new RegExp(escapeRegex(q(req, 'q')), 'i')
    filter.$or = [{ userName: re }, { action: re }, { details: re }, { entity: re }]
  }
  res.json(outAll<AuditLogT>(await AuditLog.find(filter).sort({ createdAt: -1 }).limit(500).lean()))
}

// =========================== Settings ===========================

async function getSettingsDoc(): Promise<ClinicSettings> {
  const s = await Settings.findOneAndUpdate({ _id: 'clinic' }, { $setOnInsert: { _id: 'clinic' } }, { upsert: true, returnDocument: 'after' }).lean()
  const { _id, ...rest } = s as unknown as Record<string, unknown>
  return rest as unknown as ClinicSettings
}

export async function getSettings(_req: Request, res: Response) {
  res.json(await getSettingsDoc())
}

export async function updateSettings(req: Request, res: Response) {
  const allowed = ['clinicName', 'tagline', 'address', 'phone', 'email', 'gstin', 'taxPercent', 'defaultSlotMinutes'] as const
  const update: Record<string, unknown> = {}
  for (const key of allowed) if (req.body[key] !== undefined) update[key] = req.body[key]
  if (update.taxPercent !== undefined) update.taxPercent = Math.min(100, Math.max(0, Number(update.taxPercent) || 0))
  if (update.defaultSlotMinutes !== undefined) update.defaultSlotMinutes = Math.max(5, Number(update.defaultSlotMinutes) || 20)
  await Settings.updateOne({ _id: 'clinic' }, { $set: update }, { upsert: true })
  await audit(req, 'Updated settings', 'Settings', 'Clinic settings changed')
  emitAll('settings:changed', {})
  res.json(await getSettingsDoc())
}

// =========================== Uploads ===========================

export async function uploadFile(req: Request, res: Response) {
  if (!req.file) throw new ApiError(400, 'Choose a file to upload.')
  res.status(201).json(await storeFile(req.file, req))
}

// =========================== AI module 1: symptom checker ===========================

export async function symptomCheck(req: Request, res: Response) {
  const body = req.body as SymptomCheckInput
  if (!body || (!body.symptoms?.length && !body.text?.trim())) throw new ApiError(400, 'Add at least one symptom.')
  const input: SymptomCheckInput = {
    symptoms: Array.isArray(body.symptoms) ? body.symptoms.map(String) : [],
    text: body.text?.slice(0, 1000),
    age: Number(body.age) || 30,
    gender: body.gender ?? 'other',
    durationDays: Number(body.durationDays) || 1,
    severity: body.severity ?? 'moderate',
  }
  const patientId = me(req).role === 'patient' ? (await myPatient(req)).id : undefined

  let result: Omit<SymptomCheckResult, 'id' | 'createdAt' | 'patientId'>
  try {
    // Python FastAPI service: scikit-learn model + medical rules
    result = await aiPredict(input)
  } catch (err) {
    if (err instanceof AiServiceError && err.status === 400) throw new ApiError(400, err.message)
    // AI service offline: use the built-in rule engine so the feature keeps working
    console.warn(`⚠️  AI service unavailable (${err instanceof Error ? err.message : err}); using the built-in symptom engine.`)
    try {
      const { id: _id, createdAt: _c, patientId: _p, ...rest } = analyzeSymptoms(input)
      result = rest
    } catch (e) {
      throw new ApiError(400, e instanceof Error ? e.message : 'Could not analyse these symptoms.')
    }
  }

  if (patientId) {
    const saved = await SymptomCheck.create({ ...result, patientId, createdAt: new Date().toISOString() })
    await audit(req, 'Ran symptom checker', 'AI', `Top result: ${result.conditions[0]?.name ?? 'none'} (${result.riskLevel} risk)`, saved._id)
    return res.status(201).json(out<SymptomCheckResult>(saved))
  }
  res.status(201).json({ ...result, id: `sc_preview_${Date.now()}`, createdAt: new Date().toISOString() })
}

export async function symptomHistory(req: Request, res: Response) {
  const patient = await myPatient(req)
  res.json(outAll<SymptomCheckResult>(await SymptomCheck.find({ patientId: patient.id }).sort({ createdAt: -1 }).limit(50).lean()))
}

// =========================== AI module 2: prescription OCR ===========================

export async function ocr(req: Request, res: Response) {
  if (!req.file) throw new ApiError(400, 'Upload a photo of the prescription.')
  try {
    const result = await aiOcr(req.file, req.body.binarise === 'true')
    await audit(req, 'Ran prescription OCR', 'AI', `${result.medicines.length} medicine(s) found, ${Math.round(result.confidence * 100)}% text confidence (${result.engine})`)
    res.json(result)
  } catch (err) {
    if (err instanceof AiServiceError) throw new ApiError(err.status, err.message)
    throw err
  }
}

// =========================== System status (admin) ===========================

export async function systemStatus(_req: Request, res: Response) {
  const db = mongoose.connection.db
  const [stats, ai] = await Promise.all([db?.stats().catch(() => null), aiHealth()])
  res.json({
    api: { ok: true, uptimeSeconds: Math.round(process.uptime()), node: process.version, env: config.isProd ? 'production' : 'development' },
    database: {
      ok: mongoose.connection.readyState === 1,
      name: mongoose.connection.name,
      host: mongoose.connection.host,
      sizeKb: stats ? Math.round((stats.dataSize + stats.indexSize) / 1024) : 0,
      collections: stats?.collections ?? 0,
    },
    storage: storageMode(),
    ai,
    realtime: { connectedClients: connectedClients() },
    email: mailEnabled(),
    googleOAuth: Boolean(config.googleClientId),
    demoReset: config.allowDemoReset,
  })
}

export async function resetDemo(req: Request, res: Response) {
  if (!config.allowDemoReset) throw new ApiError(403, 'Resetting demo data is turned off on this server (ALLOW_DEMO_RESET=false).')
  const { loadDemoData } = await import('../seed/load.js')
  const counts = await loadDemoData()
  await audit(req, 'Reset demo data', 'Settings', 'All data replaced with the demo clinic')
  emitAll('settings:changed', {})
  res.status(201).json({ ok: true, counts })
}
