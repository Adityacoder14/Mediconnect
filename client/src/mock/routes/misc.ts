import { addDays, format, parseISO, startOfMonth, subMonths } from 'date-fns'
import { analyzeSymptoms } from '@/ai/symptomEngine'
import { recognizePrescription } from '@/ai/ocrEngine'
import type { AdminOverview, AppointmentStatus, DoctorOverview, LabOrderStatus, LabOverview, ReceptionOverview, SymptomCheckInput } from '@/types'
import { saveFile } from '../files'
import { audit, doctorName, myDoctor, myPatient, todayStr } from '../helpers'
import { api, ApiError } from '../router'

const MAX_UPLOAD = 8 * 1024 * 1024

export function registerMiscRoutes(): void {
  // ---------------- Notifications ----------------
  api.get('/notifications', (ctx) => {
    const me = ctx.me()
    return ctx.db.notifications
      .filter((n) => n.userId === me.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 100)
  })

  api.patch('/notifications/read-all', (ctx) => {
    const me = ctx.me()
    ctx.db.notifications.forEach((n) => {
      if (n.userId === me.id) n.read = true
    })
    return { ok: true }
  })

  api.patch('/notifications/:id/read', (ctx) => {
    const n = ctx.db.notifications.find((x) => x.id === ctx.params.id && x.userId === ctx.me().id)
    if (!n) throw new ApiError(404, 'Notification not found.')
    n.read = true
    return n
  })

  api.delete('/notifications/:id', (ctx) => {
    const me = ctx.me()
    ctx.db.notifications = ctx.db.notifications.filter((n) => !(n.id === ctx.params.id && n.userId === me.id))
    return { ok: true }
  })

  // ---------------- Analytics ----------------
  api.get('/analytics/admin', (ctx) => {
    const db = ctx.db
    const today = todayStr()
    const monthStart = format(startOfMonth(new Date()), 'yyyy-MM-dd')
    const paid = db.invoices.filter((i) => i.status === 'paid' && i.paidAt)
    const revenueOf = (from: string, to: string) => paid.filter((i) => i.paidAt!.slice(0, 10) >= from && i.paidAt!.slice(0, 10) <= to).reduce((s, i) => s + i.total, 0)
    const rated = db.appointments.filter((a) => a.rating)

    const trend: AdminOverview['appointmentsTrend'] = []
    for (let i = 29; i >= 0; i--) {
      const d = format(addDays(new Date(), -i), 'yyyy-MM-dd')
      const day = db.appointments.filter((a) => a.date === d)
      trend.push({
        date: d,
        booked: day.length,
        completed: day.filter((a) => a.status === 'completed').length,
        cancelled: day.filter((a) => a.status === 'cancelled' || a.status === 'no_show').length,
      })
    }

    const revenueByMonth: AdminOverview['revenueByMonth'] = []
    for (let i = 4; i >= 0; i--) {
      const start = startOfMonth(subMonths(new Date(), i))
      const end = startOfMonth(subMonths(new Date(), i - 1))
      const from = format(start, 'yyyy-MM-dd')
      const to = format(addDays(end, -1), 'yyyy-MM-dd')
      revenueByMonth.push({ month: format(start, 'MMM'), revenue: revenueOf(from, to) })
    }

    const since90 = format(addDays(new Date(), -90), 'yyyy-MM-dd')
    const recentAppts = db.appointments.filter((a) => a.date >= since90 && a.date <= today)
    const deptCounts = new Map<string, number>()
    for (const a of recentAppts) {
      const doc = db.doctors.find((d) => d.id === a.doctorId)
      const dept = db.departments.find((x) => x.id === doc?.departmentId)?.name ?? 'Other'
      deptCounts.set(dept, (deptCounts.get(dept) ?? 0) + 1)
    }

    const since30 = format(addDays(new Date(), -30), 'yyyy-MM-dd')
    const last30 = db.appointments.filter((a) => a.date >= since30 && a.date <= today)
    const statuses: AppointmentStatus[] = ['completed', 'confirmed', 'checked_in', 'in_consultation', 'cancelled', 'no_show']

    const topDoctors = db.doctors
      .map((d) => {
        const appts = last30.filter((a) => a.doctorId === d.id)
        const revenue = paid.filter((i) => i.paidAt!.slice(0, 10) >= since30 && appts.some((a) => a.id === i.appointmentId)).reduce((s, i) => s + i.total, 0)
        return { doctorId: d.id, name: doctorName(db, d.id), specialization: d.specialization, appointments: appts.length, rating: d.rating, revenue }
      })
      .sort((a, b) => b.appointments - a.appointments)
      .slice(0, 6)

    const result: AdminOverview = {
      totals: {
        patients: db.patients.length,
        doctors: db.doctors.length,
        staff: db.users.filter((u) => u.role === 'receptionist' || u.role === 'lab' || u.role === 'admin').length,
        appointmentsToday: db.appointments.filter((a) => a.date === today && a.status !== 'cancelled').length,
        appointmentsMonth: db.appointments.filter((a) => a.date >= monthStart && a.date <= today).length,
        revenueMonth: revenueOf(monthStart, today),
        revenueToday: revenueOf(today, today),
        pendingLab: db.labOrders.filter((o) => ['ordered', 'sample_collected', 'processing'].includes(o.status)).length,
        unpaidInvoices: db.invoices.filter((i) => i.status === 'unpaid').length,
        unpaidAmount: db.invoices.filter((i) => i.status === 'unpaid').reduce((s, i) => s + i.total, 0),
        avgRating: rated.length ? Math.round((rated.reduce((s, a) => s + a.rating!.stars, 0) / rated.length) * 10) / 10 : 0,
      },
      appointmentsTrend: trend,
      revenueByMonth,
      departmentLoad: [...deptCounts.entries()].map(([department, count]) => ({ department, count })).sort((a, b) => b.count - a.count),
      statusBreakdown: statuses.map((status) => ({ status, count: last30.filter((a) => a.status === status).length })).filter((s) => s.count > 0),
      topDoctors,
      recentActivity: [...db.auditLogs].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 8),
    }
    return result
  }, { roles: ['admin'] })

  api.get('/analytics/doctor', (ctx) => {
    const db = ctx.db
    const doctor = myDoctor(ctx)
    const today = todayStr()
    const mine = db.appointments.filter((a) => a.doctorId === doctor.id)
    const todays = mine.filter((a) => a.date === today)
    const weekTrend: DoctorOverview['weekTrend'] = []
    for (let i = 6; i >= 0; i--) {
      const d = addDays(new Date(), -i)
      const ds = format(d, 'yyyy-MM-dd')
      weekTrend.push({ day: format(d, 'EEE'), count: mine.filter((a) => a.date === ds && a.status === 'completed').length })
    }
    const monthStart = format(startOfMonth(new Date()), 'yyyy-MM-dd')
    const result: DoctorOverview = {
      today: {
        total: todays.filter((a) => a.status !== 'cancelled').length,
        waiting: todays.filter((a) => a.status === 'checked_in').length,
        completed: todays.filter((a) => a.status === 'completed').length,
        remaining: todays.filter((a) => a.status === 'confirmed').length,
        inConsultation: todays.filter((a) => a.status === 'in_consultation').length,
      },
      weekTrend,
      patientsSeen: new Set(mine.filter((a) => a.status === 'completed').map((a) => a.patientId)).size,
      rating: doctor.rating,
      ratingCount: doctor.ratingCount,
      pendingLabResults: db.labOrders.filter((o) => o.doctorId === doctor.id && o.status !== 'completed' && o.status !== 'cancelled').length,
      prescriptionsThisMonth: db.prescriptions.filter((r) => r.doctorId === doctor.id && r.createdAt.slice(0, 10) >= monthStart).length,
    }
    return result
  }, { roles: ['doctor'] })

  api.get('/analytics/reception', (ctx) => {
    const db = ctx.db
    const today = todayStr()
    const todays = db.appointments.filter((a) => a.date === today)
    const result: ReceptionOverview = {
      today: {
        total: todays.length,
        checkedIn: todays.filter((a) => ['checked_in', 'in_consultation', 'completed'].includes(a.status)).length,
        waiting: todays.filter((a) => a.status === 'checked_in').length,
        completed: todays.filter((a) => a.status === 'completed').length,
        cancelled: todays.filter((a) => a.status === 'cancelled').length,
        noShow: todays.filter((a) => a.status === 'no_show').length,
      },
      revenueToday: db.invoices.filter((i) => i.status === 'paid' && i.paidAt?.slice(0, 10) === today).reduce((s, i) => s + i.total, 0),
      unpaidInvoices: db.invoices.filter((i) => i.status === 'unpaid').length,
      newPatientsToday: db.patients.filter((p) => p.createdAt.slice(0, 10) === today).length,
    }
    return result
  }, { roles: ['receptionist', 'admin'] })

  api.get('/analytics/lab', (ctx) => {
    const db = ctx.db
    const today = todayStr()
    const byStatus = { ordered: 0, sample_collected: 0, processing: 0, completed: 0, cancelled: 0 } as Record<LabOrderStatus, number>
    for (const o of db.labOrders) byStatus[o.status]++
    const done = db.labOrders.filter((o) => o.status === 'completed' && o.completedAt)
    const recentDone = done.filter((o) => o.completedAt! >= addDays(new Date(), -30).toISOString())
    const avgHours = recentDone.length
      ? recentDone.reduce((s, o) => s + (parseISO(o.completedAt!).getTime() - parseISO(o.orderedAt).getTime()) / 3600000, 0) / recentDone.length
      : 0
    const since7 = addDays(new Date(), -7).toISOString()
    const catCounts = new Map<string, number>()
    for (const o of db.labOrders.filter((x) => x.orderedAt >= since7)) {
      const cat = db.labTests.find((t) => t.id === o.testId)?.category ?? 'Other'
      catCounts.set(cat, (catCounts.get(cat) ?? 0) + 1)
    }
    const result: LabOverview = {
      byStatus,
      urgentPending: db.labOrders.filter((o) => o.priority === 'urgent' && ['ordered', 'sample_collected', 'processing'].includes(o.status)).length,
      completedToday: done.filter((o) => o.completedAt!.slice(0, 10) === today).length,
      avgTurnaroundHours: Math.round(avgHours * 10) / 10,
      byCategory: [...catCounts.entries()].map(([category, count]) => ({ category, count })).sort((a, b) => b.count - a.count),
    }
    return result
  }, { roles: ['lab', 'admin'] })

  // ---------------- Audit logs ----------------
  api.get('/audit-logs', (ctx) => {
    const { q, role } = ctx.query
    let list = [...ctx.db.auditLogs].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    if (role) list = list.filter((l) => l.role === role)
    if (q) {
      const s = q.toLowerCase()
      list = list.filter((l) => l.userName.toLowerCase().includes(s) || l.action.toLowerCase().includes(s) || l.details.toLowerCase().includes(s) || l.entity.toLowerCase().includes(s))
    }
    return list.slice(0, 500)
  }, { roles: ['admin'] })

  // ---------------- Settings ----------------
  api.get('/settings', (ctx) => ctx.db.settings, { public: true })

  api.patch('/settings', (ctx) => {
    const allowed = ['clinicName', 'tagline', 'address', 'phone', 'email', 'gstin', 'taxPercent', 'defaultSlotMinutes'] as const
    for (const key of allowed) {
      if (ctx.body[key] !== undefined) (ctx.db.settings as unknown as Record<string, unknown>)[key] = ctx.body[key]
    }
    ctx.db.settings.taxPercent = Number(ctx.db.settings.taxPercent) || 0
    ctx.db.settings.defaultSlotMinutes = Number(ctx.db.settings.defaultSlotMinutes) || 20
    audit(ctx, 'Updated settings', 'Settings', 'Clinic settings changed')
    ctx.emit('settings:changed', {})
    return ctx.db.settings
  }, { roles: ['admin'] })

  // ---------------- File uploads (the real server uses Cloudinary) ----------------
  api.post('/uploads', async (ctx) => {
    const file = ctx.body.file as File | undefined
    if (!file) throw new ApiError(400, 'Choose a file to upload.')
    if (file.size > MAX_UPLOAD) throw new ApiError(400, 'Files must be smaller than 8 MB.')
    if (!/^(image\/|application\/pdf)/.test(file.type)) throw new ApiError(400, 'Upload an image (JPG, PNG) or a PDF.')
    return saveFile(file)
  })

  // ---------------- AI module 1: symptom checker ----------------
  api.post('/ai/symptom-check', (ctx) => {
    const input = ctx.body as SymptomCheckInput
    if (!input || (!input.symptoms?.length && !input.text?.trim())) throw new ApiError(400, 'Add at least one symptom.')
    let result
    try {
      const patientId = ctx.me().role === 'patient' ? myPatient(ctx).id : undefined
      result = analyzeSymptoms({ ...input, age: Number(input.age) || 30, durationDays: Number(input.durationDays) || 1 }, patientId)
    } catch (err) {
      throw new ApiError(400, err instanceof Error ? err.message : 'Could not analyse these symptoms.')
    }
    if (result.patientId) {
      ctx.db.symptomChecks.push(result)
      if (ctx.db.symptomChecks.length > 200) ctx.db.symptomChecks.shift()
      audit(ctx, 'Ran symptom checker', 'AI', `Top result: ${result.conditions[0]?.name ?? 'none'} (${result.riskLevel} risk)`, result.id)
    }
    return result
  })

  api.get('/ai/symptom-checks', (ctx) => {
    const patient = myPatient(ctx)
    return ctx.db.symptomChecks.filter((s) => s.patientId === patient.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  }, { roles: ['patient'] })

  // ---------------- AI module 2: prescription OCR ----------------
  api.post('/ai/ocr', async (ctx) => {
    const file = ctx.body.file as File | undefined
    if (!file) throw new ApiError(400, 'Upload a photo of the prescription.')
    if (!file.type.startsWith('image/')) throw new ApiError(400, 'Upload a JPG or PNG photo of the prescription.')
    try {
      const result = await recognizePrescription(file, { binarise: ctx.body.binarise === 'true' })
      audit(ctx, 'Ran prescription OCR', 'AI', `${result.medicines.length} medicine(s) found, ${Math.round(result.confidence * 100)}% text confidence`)
      return result
    } catch (err) {
      throw new ApiError(502, err instanceof Error ? err.message : 'OCR failed. Try a clearer photo.')
    }
  }, { roles: ['doctor'] })
}
