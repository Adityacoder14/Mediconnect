/**
 * Builds the demo database: ~4 months of history plus a live "today"
 * (a doctor's queue, pending lab tests, unpaid bills) so every screen
 * has something to show during a demo. All data is fictional.
 */
import { addDays, addMinutes, differenceInYears, format, parseISO } from 'date-fns'
import { analyzeSymptoms } from '@/ai/symptomEngine'
import type {
  Appointment,
  AppointmentStatus,
  AppNotification,
  AuditLog,
  Consultation,
  DayAvailability,
  Doctor,
  Invoice,
  LabOrder,
  LabResult,
  LabTest,
  MedicineIntake,
  NotificationType,
  Patient,
  PaymentMethod,
  Prescription,
  Role,
  Vitals,
} from '@/types'
import { computeFlag, refRangeText } from '@/utils/lab'
import { hashPassword } from './auth'
import type { Db, StoredUser } from './db'
import { CASES, CLINIC, DEPARTMENTS, DOCTOR_SEEDS, LAB_TESTS, PATIENT_SEEDS, REVIEW_COMMENTS, STAFF_SEEDS, type CaseTemplate, type DoctorSeed } from './seedData'

// ---------- deterministic random numbers (same demo data on every reset) ----------
function mulberry32(seed: number) {
  let s = seed
  return () => {
    s |= 0
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function createSeed(version: number): Db {
  const rand = mulberry32(20261008)
  const pick = <T,>(arr: T[]): T => arr[Math.floor(rand() * arr.length)]
  const chance = (p: number) => rand() < p
  const between = (min: number, max: number) => min + Math.floor(rand() * (max - min + 1))
  const round1 = (n: number) => Math.round(n * 10) / 10

  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const dayStr = (offset: number) => format(addDays(today, offset), 'yyyy-MM-dd')
  const at = (offset: number, time: string, plusMinutes = 0) => {
    const [h, mi] = time.split(':').map(Number)
    const d = addDays(today, offset)
    d.setHours(h, mi, 0, 0)
    return addMinutes(d, plusMinutes).toISOString()
  }

  const counters: Record<string, number> = { APT: 1000, RX: 5000, LAB: 3000, INV: 7000, PAT: 0 }
  const next = (key: string) => ++counters[key]
  const code = (key: string) => {
    const n = next(key)
    if (key === 'INV') return `INV-${today.getFullYear()}-${n}`
    return `${key}-${n}`
  }

  const passwordHash = hashPassword('Demo@123')

  // ---------- users ----------
  const users: StoredUser[] = []
  const mkUser = (id: string, name: string, email: string, phone: string, role: Role, createdOffset: number): StoredUser => {
    const u: StoredUser = {
      id, name, email, phone: `+91 ${phone.slice(0, 5)} ${phone.slice(5)}`, role, isActive: true, provider: 'local',
      createdAt: at(createdOffset, '10:00'), lastLoginAt: at(-between(0, 3), '09:15'), passwordHash,
    }
    users.push(u)
    return u
  }

  for (const s of STAFF_SEEDS) mkUser(s.id, s.name, s.email, s.phone, s.role, -400)

  // ---------- doctors ----------
  const weekly = (seed: DoctorSeed): DayAvailability[] =>
    Array.from({ length: 7 }, (_, day) => ({
      day,
      enabled: seed.days.includes(day),
      sessions: seed.days.includes(day) ? seed.sessions.map((s) => ({ ...s })) : [],
    }))

  const doctors: Doctor[] = DOCTOR_SEEDS.map((s, i) => {
    const user = mkUser(`u_${s.id}`, s.name, s.email, s.phone, 'doctor', -380 + i * 7)
    return {
      id: s.id, userId: user.id, departmentId: s.departmentId, specialization: s.specialization, qualification: s.qualification,
      registrationNo: `MMC-${2026 - s.experienceYears}-${String(40213 + i * 731).padStart(5, '0')}`,
      experienceYears: s.experienceYears, fee: s.fee, bio: s.bio, languages: s.languages, rating: 0, ratingCount: 0,
      slotMinutes: s.slotMinutes, availability: weekly(s), room: s.room, videoConsult: s.videoConsult, leaves: [],
    }
  })
  const doctorById = (id: string) => doctors.find((d) => d.id === id)!
  const doctorUser = (d: Doctor) => users.find((u) => u.id === d.userId)!

  // ---------- patients ----------
  const patients: Patient[] = PATIENT_SEEDS.map((s, i) => {
    const user = mkUser(`u_${s.id}`, s.name, s.email, s.phone, 'patient', -300 + i * 9)
    return {
      id: s.id, userId: user.id, code: `MC-P-${String(next('PAT')).padStart(4, '0')}`, gender: s.gender, dob: s.dob,
      bloodGroup: s.bloodGroup, address: s.address, emergencyContact: s.contact, allergies: s.allergies,
      chronicConditions: s.chronic, heightCm: s.heightCm, createdAt: user.createdAt,
    }
  })
  // A Google sign-in patient, to show both login types in the users list
  const googleUser = users.find((u) => u.id === 'u_p_ayesha')
  if (googleUser) googleUser.provider = 'google'

  const patientSeed = (id: string) => PATIENT_SEEDS.find((p) => p.id === id)!
  const ageOf = (p: Patient) => differenceInYears(today, parseISO(p.dob))
  const nameOfPatient = (id: string) => PATIENT_SEEDS.find((p) => p.id === id)?.name ?? 'Patient'

  const labTests: LabTest[] = LAB_TESTS.map((t) => ({ ...t, parameters: t.parameters.map((p) => ({ ...p })) }))
  const testByCode = (c: string) => labTests.find((t) => t.code === c)!

  const appointments: Appointment[] = []
  const consultations: Consultation[] = []
  const vitals: Vitals[] = []
  const prescriptions: Prescription[] = []
  const labOrders: LabOrder[] = []
  const invoices: Invoice[] = []
  const notifications: AppNotification[] = []
  const auditLogs: AuditLog[] = []
  const medicineIntakes: MedicineIntake[] = []
  const taken = new Set<string>() // doctor|date|time

  const audit = (userId: string, action: string, entity: string, details: string, when: string, entityId?: string) => {
    const u = users.find((x) => x.id === userId)
    auditLogs.push({
      id: `log_${auditLogs.length + 1}`, userId, userName: u?.name ?? 'System', role: u?.role ?? 'system', action, entity,
      entityId, details, createdAt: when,
    })
  }

  const notify = (userId: string, type: NotificationType, title: string, message: string, when: string, read: boolean, link?: string) => {
    notifications.push({ id: `n_${notifications.length + 1}`, userId, type, title, message, link, read, createdAt: when })
  }

  // ---------- lab result generation ----------
  const genValue = (p: LabTest['parameters'][number], direction?: 'high' | 'low' | 'positive'): string => {
    if (p.refText !== undefined) {
      if (direction === 'positive') {
        if (p.refText === 'Negative') return 'Positive'
        if (p.refText.startsWith('Below')) return '1:160'
        if (p.refText === 'Nil') return 'Trace'
        return 'Abnormal'
      }
      return p.refText
    }
    const low = p.refLow ?? (p.refHigh ?? 10) * 0.4
    const high = p.refHigh ?? low * 1.8
    let v: number
    if (direction === 'high') v = high * (1.15 + rand() * 0.45)
    else if (direction === 'low') v = Math.max(0, low * (0.45 + rand() * 0.35))
    else v = low + (high - low) * (0.2 + rand() * 0.6)
    if (high >= 1000) return String(Math.round(v / 10) * 10)
    if (high >= 20) return String(Math.round(v))
    return String(round1(v))
  }

  const makeResults = (test: LabTest, abnormal?: CaseTemplate['abnormal']): LabResult[] =>
    test.parameters.map((p) => {
      const value = genValue(p, abnormal?.[p.name])
      return { parameter: p.name, value, unit: p.unit, refRange: refRangeText(p), flag: computeFlag(p, value) }
    })

  const makeVitals = (patientId: string, offset: number, time: string, source: Vitals['source'], recordedBy: string, override?: Partial<Vitals>): Vitals => {
    const s = patientSeed(patientId)
    const v: Vitals = {
      id: `v_${vitals.length + 1}`, patientId, recordedAt: at(offset, time), recordedBy, source,
      bpSystolic: s.bp[0] + between(-6, 8), bpDiastolic: s.bp[1] + between(-4, 5), pulse: between(68, 92),
      temperature: round1(97.8 + rand() * 1.2), spo2: between(96, 99), weightKg: round1(s.weightKg + (rand() - 0.5) * 1.6),
      heightCm: s.heightCm, ...override,
    }
    vitals.push(v)
    return v
  }

  // ---------- visit = appointment + consultation + prescription + labs + invoice ----------
  interface VisitOptions {
    template?: CaseTemplate
    labStatus?: LabOrder['status']
    labPriority?: LabOrder['priority']
    forceLabs?: boolean
    invoiceStatus?: Invoice['status']
    method?: PaymentMethod
    vitalsOverride?: Partial<Vitals>
    rating?: { stars: number; comment: string } | null
    labResultsOverride?: Record<string, Record<string, string>>
  }

  const addAppointment = (doctorId: string, patientId: string, offset: number, time: string, status: AppointmentStatus, reason: string, extra: Partial<Appointment> = {}): Appointment => {
    const doctor = doctorById(doctorId)
    const a: Appointment = {
      id: `a_${appointments.length + 1}`, code: code('APT'), patientId, doctorId, date: dayStr(offset), time, type: 'in_person', status, reason,
      bookedBy: `u_${patientId}`, createdAt: at(Math.min(offset, 0) - between(1, 6), '20:30'), ...extra, // never booked in the future
    }
    if (a.type === 'video' && !a.meetingLink) a.meetingLink = `https://meet.jit.si/MediConnect-${a.code}-${doctor.id.slice(2)}`
    if (status === 'cancelled') {
      a.cancelledAt = at(Math.min(offset - 1, -1), '18:00')
      a.cancelReason = a.cancelReason ?? pick(['Patient called to cancel', 'Feeling better', 'Travelling out of town', 'Clashed with office meeting'])
    }
    if (status === 'checked_in' || status === 'in_consultation' || status === 'completed') a.checkedInAt = a.checkedInAt ?? at(offset, time, -between(8, 20))
    if (status === 'in_consultation' || status === 'completed') a.startedAt = a.startedAt ?? at(offset, time, between(0, 10))
    appointments.push(a)
    taken.add(`${doctorId}|${a.date}|${time}`)
    return a
  }

  const completeVisit = (a: Appointment, offset: number, opts: VisitOptions = {}) => {
    const doctor = doctorById(a.doctorId)
    const dUser = doctorUser(doctor)
    const template = opts.template ?? pick(CASES[doctor.departmentId])
    a.completedAt = at(offset, a.time, doctor.slotMinutes + between(0, 8))

    let vitalsId: string | undefined
    if (opts.vitalsOverride || chance(0.75)) vitalsId = makeVitals(a.patientId, offset, a.time, 'clinic', dUser.id, opts.vitalsOverride).id

    const rx: Prescription = {
      id: `rx_${prescriptions.length + 1}`, code: code('RX'), patientId: a.patientId, doctorId: doctor.id, appointmentId: a.id,
      diagnosis: template.diagnosis, medicines: template.medicines.map((x) => ({ ...x })), advice: template.advice,
      followUpDate: chance(0.5) ? dayStr(offset + pick([7, 14, 30])) : undefined, source: 'digital', createdAt: a.completedAt,
    }
    prescriptions.push(rx)

    const orderIds: string[] = []
    const items: Invoice['items'] = [{ description: `Consultation: ${dUser.name}`, category: 'consultation', quantity: 1, unitPrice: doctor.fee }]
    if (template.labs && (opts.forceLabs || chance(0.5))) {
      for (const testCode of template.labs) {
        const test = testByCode(testCode)
        const status = opts.labStatus ?? 'completed'
        const order: LabOrder = {
          id: `lo_${labOrders.length + 1}`, code: code('LAB'), patientId: a.patientId, doctorId: doctor.id, appointmentId: a.id,
          testId: test.id, status, priority: opts.labPriority ?? (chance(0.15) ? 'urgent' : 'routine'), notes: '', orderedAt: a.completedAt,
        }
        if (status !== 'ordered') order.sampleCollectedAt = addMinutes(parseISO(a.completedAt), between(10, 40)).toISOString()
        if (status === 'processing' || status === 'completed') order.processingAt = addMinutes(parseISO(order.sampleCollectedAt!), between(20, 90)).toISOString()
        if (status === 'completed') {
          order.completedAt = addMinutes(parseISO(order.processingAt!), test.turnaroundHours * 60 * (0.4 + rand() * 0.5)).toISOString()
          const results = makeResults(test, template.abnormal)
          const override = opts.labResultsOverride?.[test.code]
          if (override) {
            for (const r of results) {
              if (override[r.parameter] !== undefined) {
                r.value = override[r.parameter]
                r.flag = computeFlag(test.parameters.find((p) => p.name === r.parameter)!, r.value)
              }
            }
          }
          order.results = results
          order.remarks = results.some((r) => r.flag !== 'normal') ? 'Values outside the reference range are flagged. Please correlate clinically.' : 'All values within reference range.'
          order.technicianId = pick(['u_kiran', 'u_swati'])
        }
        labOrders.push(order)
        orderIds.push(order.id)
        items.push({ description: test.name, category: 'lab', quantity: 1, unitPrice: test.price })
      }
    }

    const consultation: Consultation = {
      id: `c_${consultations.length + 1}`, appointmentId: a.id, patientId: a.patientId, doctorId: doctor.id, date: a.date,
      chiefComplaint: template.complaint, symptoms: template.symptoms, diagnosis: template.diagnosis, notes: template.notes,
      vitalsId, prescriptionId: rx.id, labOrderIds: orderIds, followUpDate: rx.followUpDate, createdAt: a.completedAt,
    }
    consultations.push(consultation)

    const patient = patients.find((p) => p.id === a.patientId)!
    const subtotal = items.reduce((s, it) => s + it.unitPrice * it.quantity, 0)
    const discount = ageOf(patient) >= 60 ? Math.round(subtotal * 0.1) : 0
    const status = opts.invoiceStatus ?? (offset < -5 ? (chance(0.97) ? 'paid' : 'unpaid') : chance(0.65) ? 'paid' : 'unpaid')
    const inv: Invoice = {
      id: `inv_${invoices.length + 1}`, code: code('INV'), patientId: a.patientId, appointmentId: a.id, items, subtotal, discount,
      taxPercent: 0, tax: 0, total: subtotal - discount, status, createdAt: a.completedAt, createdBy: pick(['u_pooja', 'u_anil']),
    }
    if (status === 'paid') {
      inv.paymentMethod = opts.method ?? pick<PaymentMethod>(['upi', 'upi', 'upi', 'cash', 'card', 'online'])
      inv.paidAt = addMinutes(parseISO(a.completedAt), between(5, 40)).toISOString()
      inv.transactionRef = inv.paymentMethod === 'cash' ? undefined : `TXN${between(100000, 999999)}${between(10, 99)}`
    }
    invoices.push(inv)

    a.consultationId = consultation.id
    a.prescriptionId = rx.id
    a.invoiceId = inv.id

    const rating = opts.rating === undefined ? (chance(0.45) ? (() => {
      const stars = pick([5, 5, 5, 4, 4, 3])
      return { stars, comment: pick(REVIEW_COMMENTS[stars]) }
    })() : null) : opts.rating
    if (rating) a.rating = { ...rating, createdAt: addMinutes(parseISO(a.completedAt), 180).toISOString() }
    return { rx, inv, consultation, orderIds }
  }

  // ---------- slot helper ----------
  const slotsFor = (doctor: Doctor, date: Date): string[] => {
    const avail = doctor.availability[date.getDay()]
    if (!avail?.enabled) return []
    const out: string[] = []
    for (const s of avail.sessions) {
      const [sh, sm] = s.start.split(':').map(Number)
      const [eh, em] = s.end.split(':').map(Number)
      for (let t = sh * 60 + sm; t + doctor.slotMinutes <= eh * 60 + em; t += doctor.slotMinutes) {
        out.push(`${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`)
      }
    }
    return out
  }

  // ---------- scripted demo patient history (Rahul Verma) ----------
  const rahulVisit1 = addAppointment('d_ananya', 'p_rahul', -92, '10:20', 'completed', 'Fever with sore throat for 2 days', { tokenNumber: 3 })
  completeVisit(rahulVisit1, -92, {
    template: { complaint: 'Fever with sore throat for 2 days', symptoms: ['Fever', 'Sore throat', 'Body ache'], diagnosis: 'Acute viral pharyngitis', notes: 'Pharynx congested, no exudate. Chest clear.', medicines: [{ name: 'Paracetamol', dosage: '650 mg', frequency: '1-1-1 (Thrice daily)', duration: '3 days', instructions: 'After food' }, { name: 'Levocetirizine', dosage: '5 mg', frequency: '0-0-1 (Once daily, night)', duration: '5 days', instructions: 'At bedtime' }], advice: 'Warm salt-water gargles. Plenty of fluids. Note: allergic to penicillin.', labs: ['CBC'] },
    forceLabs: true, invoiceStatus: 'paid', method: 'upi',
    vitalsOverride: { bpSystolic: 146, bpDiastolic: 94, pulse: 96, temperature: 100.8, spo2: 98, weightKg: 82.4 },
    rating: { stars: 5, comment: 'Explained everything clearly and the medicines worked within two days.' },
  })

  const rahulVisit2 = addAppointment('d_rohan', 'p_rahul', -46, '11:00', 'completed', 'High BP readings at home (150/95)', { tokenNumber: 2 })
  completeVisit(rahulVisit2, -46, {
    template: { complaint: 'High BP readings at home (around 150/95)', symptoms: ['Headache', 'Dizziness'], diagnosis: 'Stage 1 hypertension with borderline dyslipidaemia', notes: 'ECG: normal sinus rhythm. No target organ damage.', medicines: [{ name: 'Amlodipine', dosage: '5 mg', frequency: '1-0-0 (Once daily, morning)', duration: '30 days', instructions: 'After food' }], advice: 'Reduce salt. Walk 30 minutes daily. Keep a home BP log.', labs: ['LIPID', 'KFT'] },
    forceLabs: true, invoiceStatus: 'paid', method: 'card',
    vitalsOverride: { bpSystolic: 150, bpDiastolic: 96, pulse: 84, temperature: 98.2, spo2: 98, weightKg: 81.6 },
    labResultsOverride: { LIPID: { 'Total cholesterol': '214', 'LDL cholesterol': '142', 'HDL cholesterol': '38', Triglycerides: '168', 'VLDL cholesterol': '34' } },
    rating: { stars: 4, comment: 'Thorough check-up and a clear plan for my BP.' },
  })

  const rahulCheck = analyzeSymptoms({ symptoms: ['fatigue', 'body_ache', 'headache', 'dizziness'], age: 35, gender: 'male', durationDays: 21, severity: 'moderate' }, 'p_rahul')
  rahulCheck.createdAt = at(-11, '21:40')
  rahulCheck.id = 'sc_rahul_1'

  const rahulVisit3 = addAppointment('d_ananya', 'p_rahul', -10, '11:40', 'completed', 'Tiredness and body ache for 3 weeks', {
    tokenNumber: 5,
    aiAssessment: { checkId: rahulCheck.id, topCondition: rahulCheck.conditions[0]?.name ?? 'Unknown', probability: rahulCheck.conditions[0]?.probability ?? 0, riskLevel: rahulCheck.riskLevel, symptoms: ['Tiredness', 'Body ache', 'Headache', 'Dizziness'] },
  })
  const visit3 = completeVisit(rahulVisit3, -10, {
    template: { complaint: 'Tiredness and body ache for 3 weeks', symptoms: ['Tiredness', 'Body ache', 'Headache'], diagnosis: 'Vitamin D deficiency; hypertension on treatment', notes: 'BP better controlled on amlodipine. Generalised muscle tenderness.', medicines: [{ name: 'Cholecalciferol (Vitamin D3)', dosage: '60000 IU', frequency: 'Once a week', duration: '8 weeks', instructions: 'After food' }, { name: 'Amlodipine', dosage: '5 mg', frequency: '1-0-0 (Once daily, morning)', duration: '30 days', instructions: 'After food' }, { name: 'Calcium + Vitamin D3', dosage: '500 mg', frequency: '0-1-0 (Once daily, afternoon)', duration: '30 days', instructions: 'After food' }], advice: '20 minutes of morning sunlight daily. Continue BP log. Review in 10 days with reports.', labs: ['VITD'] },
    forceLabs: true, invoiceStatus: 'unpaid',
    vitalsOverride: { bpSystolic: 134, bpDiastolic: 86, pulse: 78, temperature: 98.4, spo2: 99, weightKg: 80.2 },
    labResultsOverride: { VITD: { '25-OH Vitamin D': '14.2' } },
    rating: null,
  })
  visit3.rx.followUpDate = dayStr(0)

  // Self-recorded BP readings trending down after treatment started
  const selfBp: [number, number, number, number][] = [
    [-88, 148, 95, 82.1], [-80, 146, 94, 82.0], [-70, 150, 96, 81.8], [-60, 147, 93, 81.7], [-52, 151, 97, 81.6],
    [-40, 142, 91, 81.3], [-33, 139, 89, 81.0], [-26, 136, 88, 80.8], [-19, 135, 87, 80.6], [-12, 133, 86, 80.4],
    [-7, 131, 85, 80.1], [-4, 129, 84, 79.9], [-1, 128, 82, 79.7],
  ]
  for (const [off, sys, dia, w] of selfBp) makeVitals('p_rahul', off, '07:30', 'self', 'u_p_rahul', { bpSystolic: sys, bpDiastolic: dia, weightKg: w, temperature: undefined, spo2: undefined, pulse: between(70, 80) })

  // Medicine schedule ticks for the last 9 days
  for (let off = -9; off <= -1; off++) {
    if (off !== -4) medicineIntakes.push({ id: `mi_${medicineIntakes.length + 1}`, patientId: 'p_rahul', prescriptionId: visit3.rx.id, medicine: 'Amlodipine', date: dayStr(off), slot: 'morning', takenAt: at(off, '08:10') })
    if (off % 3 !== 0) medicineIntakes.push({ id: `mi_${medicineIntakes.length + 1}`, patientId: 'p_rahul', prescriptionId: visit3.rx.id, medicine: 'Calcium + Vitamin D3', date: dayStr(off), slot: 'afternoon', takenAt: at(off, '14:05') })
  }
  medicineIntakes.push({ id: `mi_${medicineIntakes.length + 1}`, patientId: 'p_rahul', prescriptionId: visit3.rx.id, medicine: 'Cholecalciferol (Vitamin D3)', date: dayStr(-9), slot: 'morning', takenAt: at(-9, '08:15') })
  medicineIntakes.push({ id: `mi_${medicineIntakes.length + 1}`, patientId: 'p_rahul', prescriptionId: visit3.rx.id, medicine: 'Cholecalciferol (Vitamin D3)', date: dayStr(-2), slot: 'morning', takenAt: at(-2, '08:20') })

  // An older paper prescription digitised with OCR (matches public/samples/prescription-handwritten.jpg)
  prescriptions.push({
    id: `rx_${prescriptions.length + 1}`, code: code('RX'), patientId: 'p_vijay', doctorId: 'd_suresh', diagnosis: 'Acid peptic disease',
    medicines: [
      { name: 'Tab Pantoprazole', dosage: '40 mg', frequency: '1-0-0 (Once daily, morning)', duration: '14 days', instructions: 'Before food' },
      { name: 'Tab Domperidone', dosage: '10 mg', frequency: '1-1-1 (Thrice daily)', duration: '5 days', instructions: '' },
      { name: 'Syrup Sucralfate', dosage: '10 ml', frequency: '1-1-1 (Thrice daily)', duration: '7 days', instructions: '' },
    ],
    advice: 'Avoid spicy food, small meals', source: 'ocr', originalImage: '/samples/prescription-handwritten.jpg', ocrConfidence: 0.86, createdAt: at(-4, '12:10'),
  })

  // Rahul's upcoming video consultation
  addAppointment('d_priya', 'p_rahul', 3, '17:40', 'confirmed', 'Itchy red patches on the forearm', { type: 'video', createdAt: at(-1, '21:05') })

  // ---------- random history for everyone else ----------
  const otherPatients = PATIENT_SEEDS.filter((p) => p.id !== 'p_rahul')
  const children = otherPatients.filter((p) => differenceInYears(today, parseISO(p.dob)) < 14)
  const adults = otherPatients.filter((p) => differenceInYears(today, parseISO(p.dob)) >= 14)
  const women = adults.filter((p) => p.gender === 'female')
  const totalWeight = DOCTOR_SEEDS.reduce((s, d) => s + d.weight, 0)
  const pickDoctor = () => {
    let r = rand() * totalWeight
    for (const d of DOCTOR_SEEDS) {
      r -= d.weight
      if (r <= 0) return doctorById(d.id)
    }
    return doctors[0]
  }

  for (let offset = -120; offset <= 14; offset++) {
    if (offset === 0) continue // today is scripted below
    const date = addDays(today, offset)
    const count = date.getDay() === 0 ? between(0, 2) : between(4, 7)
    for (let k = 0; k < count; k++) {
      const doctor = pickDoctor()
      const free = slotsFor(doctor, date).filter((t) => !taken.has(`${doctor.id}|${dayStr(offset)}|${t}`))
      if (!free.length) continue
      const time = pick(free)
      const pool = doctor.departmentId === 'dep_ped' ? children : doctor.departmentId === 'dep_gyn' ? women : adults
      const patient = pick(pool)
      let status: AppointmentStatus
      if (offset < 0) status = chance(0.85) ? 'completed' : chance(0.55) ? 'cancelled' : 'no_show'
      else status = chance(0.94) ? 'confirmed' : 'cancelled'
      const type = doctor.videoConsult && chance(0.14) ? 'video' : 'in_person'
      const template = pick(CASES[doctor.departmentId])
      const a = addAppointment(doctor.id, patient.id, offset, time, status, template.complaint, { type })
      if (status === 'completed') {
        a.tokenNumber = between(1, 9)
        completeVisit(a, offset, { template })
      }
    }
  }

  // ---------- TODAY: a live clinic day ----------
  type Script = [doctorId: string, patientId: string, time: string, status: AppointmentStatus, reason: string, extra?: Partial<Appointment>, visit?: VisitOptions]
  const cbcCase = CASES.dep_gen[0]
  const htnCase: CaseTemplate = { ...CASES.dep_gen[5], labs: ['LIPID', 'KFT'] }
  const coughCase: CaseTemplate = { complaint: 'Cough and wheezing at night', symptoms: ['Cough', 'Wheezing'], diagnosis: 'Acute exacerbation of bronchial asthma (mild)', notes: 'Mild bilateral wheeze. SpO2 97%.', medicines: [{ name: 'Levosalbutamol', dosage: '1 mg', frequency: '1-1-1 (Thrice daily)', duration: '5 days', instructions: 'After food' }, { name: 'Montelukast', dosage: '10 mg', frequency: '0-0-1 (Once daily, night)', duration: '14 days', instructions: 'At bedtime' }], advice: 'Avoid dust. Use the inhaler as advised. Review with the CRP report.', labs: ['CRP'] }
  const todayScript: Script[] = [
    ['d_ananya', 'p_aisha', '09:00', 'completed', 'Fever and body ache since 2 days', { tokenNumber: 1 }, { template: cbcCase, forceLabs: true, labStatus: 'processing', labPriority: 'urgent', invoiceStatus: 'paid', method: 'upi', rating: null }],
    ['d_ananya', 'p_mohan', '09:20', 'completed', 'Blood pressure follow-up', { tokenNumber: 2 }, { template: htnCase, forceLabs: true, labStatus: 'sample_collected', invoiceStatus: 'unpaid', rating: null }],
    ['d_ananya', 'p_imran', '09:40', 'completed', 'Cough and wheezing at night', { tokenNumber: 3 }, { template: coughCase, forceLabs: true, labStatus: 'ordered', invoiceStatus: 'unpaid', rating: null }],
    ['d_ananya', 'p_neha', '10:00', 'cancelled', 'Recurring headache', { cancelReason: 'Patient called to cancel' }],
    ['d_ananya', 'p_ganesh', '10:20', 'checked_in', 'Diabetes follow-up with sugar reports', { tokenNumber: 4, checkedInAt: at(0, '10:05') }],
    ['d_ananya', 'p_priyanka', '10:40', 'checked_in', 'Sore throat and cold', { tokenNumber: 5, checkedInAt: at(0, '10:22') }],
    ['d_ananya', 'p_vijay', '11:00', 'checked_in', 'Acidity and bloating after meals', { tokenNumber: 6, checkedInAt: at(0, '10:41') }],
    ['d_ananya', 'p_rahul', '11:20', 'confirmed', 'Follow-up: BP check and Vitamin D report review'],
    ['d_ananya', 'p_lakshmi', '17:00', 'confirmed', 'Recurring headaches for a month', { type: 'video' }],
    ['d_ananya', 'p_siddharth', '17:20', 'confirmed', 'Ankle pain after football'],
    ['d_rohan', 'p_manoj', '10:00', 'completed', 'High BP despite medicines', { tokenNumber: 1 }, { template: CASES.dep_card[0], invoiceStatus: 'paid', method: 'card', rating: null }],
    ['d_rohan', 'p_ramesh', '18:20', 'confirmed', 'Chest heaviness on walking'],
    ['d_arjun', 'p_fatima', '10:10', 'checked_in', 'Knee pain while climbing stairs', { tokenNumber: 1, checkedInAt: at(0, '09:55') }],
    ['d_arjun', 'p_harsh', '11:30', 'confirmed', 'Lower back pain after gym'],
    ['d_sneha', 'p_aarav', '10:00', 'completed', 'Cold and fever for 2 days', { tokenNumber: 1 }, { template: CASES.dep_ped[0], invoiceStatus: 'paid', method: 'cash', rating: null }],
    ['d_priya', 'p_sneha_k', '17:20', 'confirmed', 'Acne review', { type: 'video' }],
    ['d_kavita', 'p_pallavi', '12:00', 'confirmed', 'Migraine follow-up'],
  ]
  for (const [doctorId, patientId, time, status, reason, extra, visit] of todayScript) {
    const doctor = doctorById(doctorId)
    // keep today's demo stable even if the doctor normally doesn't work on this weekday
    const dow = today.getDay()
    if (!doctor.availability[dow].enabled) {
      doctor.availability[dow] = { day: dow, enabled: true, sessions: DOCTOR_SEEDS.find((d) => d.id === doctorId)!.sessions.map((s) => ({ ...s })) }
    }
    const a = addAppointment(doctorId, patientId, 0, time, status, reason, { createdAt: at(-2, '19:10'), ...extra })
    if (status === 'completed') completeVisit(a, 0, visit)
  }

  // Lab work from yesterday that is still pending, and some finished this morning
  const yesterdayVisits: [string, string, string, LabOrder['status'], string[]][] = [
    ['d_neha', 'p_ramesh', '10:20', 'processing', ['HBA1C', 'KFT']],
    ['d_suresh', 'p_fatima', '11:15', 'ordered', ['VITD']],
    ['d_neha', 'p_sunita', '11:40', 'completed', ['HBA1C', 'FBS']],
  ]
  for (const [doctorId, patientId, time, labStatus, labs] of yesterdayVisits) {
    const key = `${doctorId}|${dayStr(-1)}|${time}`
    if (taken.has(key)) continue
    const doctor = doctorById(doctorId)
    const a = addAppointment(doctorId, patientId, -1, time, 'completed', 'Routine follow-up with tests', { tokenNumber: 2 })
    const base = pick(CASES[doctor.departmentId])
    const res = completeVisit(a, -1, { template: { ...base, labs, abnormal: { HbA1c: 'high', 'Estimated average glucose': 'high', 'Fasting blood sugar': 'high', '25-OH Vitamin D': 'low' } }, forceLabs: true, labStatus, invoiceStatus: 'paid', method: 'upi', rating: null })
    if (labStatus === 'completed') {
      for (const id of res.orderIds) {
        const o = labOrders.find((x) => x.id === id)!
        o.completedAt = at(0, '08:40')
      }
    }
  }

  // ---------- ratings -> doctor averages ----------
  for (const d of doctors) {
    const rated = appointments.filter((a) => a.doctorId === d.id && a.rating)
    d.ratingCount = rated.length
    d.rating = rated.length ? Math.round((rated.reduce((s, a) => s + (a.rating?.stars ?? 0), 0) / rated.length) * 10) / 10 : 0
  }

  // ---------- notifications for the demo accounts ----------
  const rahulInvoice = invoices.find((i) => i.appointmentId === rahulVisit3.id)!
  notify('u_p_rahul', 'appointment', 'Appointment today', 'Your follow-up with Dr. Ananya Sharma is today at 11:20 AM. Please arrive 10 minutes early.', at(0, '07:00'), false, '/patient/appointments')
  notify('u_p_rahul', 'appointment', 'Video consultation booked', 'Dr. Priya Nair, in 3 days at 5:40 PM. The join link is on your appointments page.', at(-1, '21:05'), false, '/patient/appointments')
  notify('u_p_rahul', 'billing', 'Payment due', `Invoice ${rahulInvoice.code} for ₹${rahulInvoice.total.toLocaleString('en-IN')} is unpaid. You can pay online.`, at(-10, '12:30'), false, '/patient/bills')
  notify('u_p_rahul', 'lab', 'Lab report ready', 'Your Vitamin D (25-OH) report is ready. 1 value is outside the normal range.', at(-9, '15:20'), true, '/patient/lab-reports')
  notify('u_p_rahul', 'prescription', 'New prescription', 'Dr. Ananya Sharma added a prescription to your records.', at(-10, '12:05'), true, '/patient/prescriptions')

  notify('u_d_ananya', 'queue', 'Patient checked in', 'Vijay Kumar checked in. Token 6.', at(0, '10:41'), false, '/doctor')
  notify('u_d_ananya', 'queue', 'Patient checked in', 'Priyanka Das checked in. Token 5.', at(0, '10:22'), false, '/doctor')
  notify('u_d_ananya', 'queue', 'Patient checked in', 'Ganesh Pawar checked in. Token 4.', at(0, '10:05'), true, '/doctor')
  notify('u_d_ananya', 'appointment', 'New appointment', 'Siddharth Joshi booked today at 5:20 PM.', at(-1, '19:30'), true, '/doctor/appointments')
  notify('u_d_ananya', 'lab', 'Lab results ready', 'Vitamin D report for Rahul Verma is ready to review.', at(-9, '15:20'), true, '/doctor/lab-results')

  notify('u_pooja', 'billing', 'Payment pending', 'Mohan Lal has an unpaid invoice from today.', at(0, '09:45'), false, '/reception/billing')
  notify('u_pooja', 'appointment', 'Video consultation today', 'Lakshmi Menon has a video consultation with Dr. Ananya Sharma at 5:00 PM.', at(0, '08:00'), false, '/reception/appointments')
  notify('u_pooja', 'system', 'Welcome back', 'Today has 17 appointments across 7 doctors.', at(0, '08:00'), true)

  notify('u_kiran', 'lab', 'Urgent test ordered', 'Complete blood count for Aisha Khan (urgent), ordered by Dr. Ananya Sharma.', at(0, '09:20'), false, '/lab/orders')
  notify('u_kiran', 'lab', 'New tests ordered', 'Lipid profile and kidney function test for Mohan Lal.', at(0, '09:41'), false, '/lab/orders')
  notify('u_kiran', 'lab', 'New test ordered', 'CRP for Imran Shaikh.', at(0, '10:01'), false, '/lab/orders')

  notify('u_admin', 'system', 'Weekly summary', `${patients.filter((p) => parseISO(p.createdAt) > addDays(today, -30)).length} new patients joined in the last 30 days.`, at(0, '07:30'), false, '/admin')
  notify('u_admin', 'system', 'Backup completed', 'Nightly database backup finished successfully.', at(0, '02:00'), true)

  // ---------- audit trail for the last few days ----------
  const recent = appointments.filter((a) => parseISO(a.createdAt) > addDays(today, -6)).slice(-25)
  for (const a of recent) audit(a.bookedBy, 'Booked appointment', 'Appointment', `${a.code} with ${doctorUser(doctorById(a.doctorId)).name} on ${a.date} at ${a.time}`, a.createdAt, a.id)
  for (const a of appointments.filter((x) => x.status === 'completed' && x.completedAt && parseISO(x.completedAt) > addDays(today, -4))) {
    audit(doctorById(a.doctorId).userId, 'Completed consultation', 'Appointment', `${a.code} for ${nameOfPatient(a.patientId)}`, a.completedAt!, a.id)
  }
  for (const inv of invoices.filter((i) => i.paidAt && parseISO(i.paidAt) > addDays(today, -3))) {
    audit(inv.createdBy, 'Recorded payment', 'Invoice', `${inv.code}: ₹${inv.total} by ${inv.paymentMethod?.toUpperCase()}`, inv.paidAt!, inv.id)
  }
  for (const o of labOrders.filter((x) => x.completedAt && parseISO(x.completedAt) > addDays(today, -3))) {
    audit(o.technicianId ?? 'u_kiran', 'Uploaded lab results', 'Lab order', `${o.code}: ${labTests.find((t) => t.id === o.testId)!.name}`, o.completedAt!, o.id)
  }
  audit('u_admin', 'Updated settings', 'Settings', 'Changed default slot length to 20 minutes', at(-5, '18:20'))
  audit('u_admin', 'Created user', 'User', 'Added lab staff Swati Gaikwad', at(-30, '11:00'))
  audit('u_admin', 'Logged in', 'Auth', 'Signed in with email and password', at(0, '08:55'))
  auditLogs.sort((a, b) => a.createdAt.localeCompare(b.createdAt))

  const sortedAppointments = appointments.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))

  return {
    version,
    anchorDate: format(today, 'yyyy-MM-dd'),
    users,
    departments: DEPARTMENTS.map((d) => ({ ...d })),
    doctors,
    patients,
    appointments: sortedAppointments,
    consultations,
    vitals,
    prescriptions,
    labTests,
    labOrders,
    invoices,
    notifications,
    auditLogs,
    symptomChecks: [rahulCheck],
    medicineIntakes,
    settings: { ...CLINIC },
    counters,
  }
}
