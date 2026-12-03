/**
 * All shared TypeScript types for MediConnect.
 * These shapes are the "contract" between the frontend and the backend:
 * the Express API (server/) returns objects with exactly these fields.
 */

// ---------- Users & roles ----------
export type Role = 'patient' | 'doctor' | 'receptionist' | 'lab' | 'admin'
export type Gender = 'male' | 'female' | 'other'

export interface User {
  id: string
  name: string
  email: string
  phone: string
  role: Role
  avatar?: string
  isActive: boolean
  provider: 'local' | 'google'
  createdAt: string
  lastLoginAt?: string
}

export interface Department {
  id: string
  name: string
  description: string
  /** Name of a lucide icon, e.g. "HeartPulse" */
  icon: string
  /** What a doctor in this department is called, e.g. "Cardiologist" */
  specialistTitle: string
  isActive: boolean
}

// ---------- Doctors ----------
export interface Session {
  start: string // "09:00"
  end: string // "13:00"
}

export interface DayAvailability {
  day: number // 0 = Sunday ... 6 = Saturday
  enabled: boolean
  sessions: Session[]
}

export interface Doctor {
  id: string
  userId: string
  departmentId: string
  specialization: string
  qualification: string
  registrationNo: string
  experienceYears: number
  fee: number
  bio: string
  languages: string[]
  rating: number
  ratingCount: number
  slotMinutes: number
  availability: DayAvailability[]
  room: string
  videoConsult: boolean
  /** Dates ("yyyy-MM-dd") when the doctor is not available */
  leaves: string[]
  user?: User
  department?: Department
}

// ---------- Patients ----------
export interface EmergencyContact {
  name: string
  phone: string
  relation: string
}

export interface Patient {
  id: string
  userId: string
  /** Human friendly ID printed on documents, e.g. MC-P-0007 */
  code: string
  gender: Gender
  dob: string
  bloodGroup: string
  address: string
  emergencyContact: EmergencyContact
  allergies: string[]
  chronicConditions: string[]
  heightCm?: number
  createdAt: string
  user?: User
}

// ---------- Appointments ----------
export type AppointmentStatus =
  | 'confirmed'
  | 'checked_in'
  | 'in_consultation'
  | 'completed'
  | 'cancelled'
  | 'no_show'

export type AppointmentType = 'in_person' | 'video'

export interface AiAssessment {
  checkId: string
  topCondition: string
  probability: number
  riskLevel: RiskLevel
  symptoms: string[]
}

export interface Appointment {
  id: string
  code: string
  patientId: string
  doctorId: string
  date: string // "yyyy-MM-dd"
  time: string // "HH:mm"
  type: AppointmentType
  status: AppointmentStatus
  reason: string
  tokenNumber?: number
  meetingLink?: string
  aiAssessment?: AiAssessment
  checkedInAt?: string
  startedAt?: string
  completedAt?: string
  cancelledAt?: string
  cancelReason?: string
  bookedBy: string
  createdAt: string
  rating?: { stars: number; comment: string; createdAt: string }
  consultationId?: string
  prescriptionId?: string
  invoiceId?: string
  patient?: Patient
  doctor?: Doctor
}

export interface Slot {
  time: string
  available: boolean
}

export interface SlotsResponse {
  date: string
  onLeave: boolean
  slots: Slot[]
}

// ---------- Electronic medical record (EMR) ----------
export interface Vitals {
  id: string
  patientId: string
  recordedAt: string
  recordedBy: string
  source: 'clinic' | 'self'
  bpSystolic?: number
  bpDiastolic?: number
  pulse?: number
  temperature?: number
  spo2?: number
  weightKg?: number
  heightCm?: number
  bloodSugar?: number
  notes?: string
}

export interface Consultation {
  id: string
  appointmentId: string
  patientId: string
  doctorId: string
  date: string
  chiefComplaint: string
  symptoms: string[]
  diagnosis: string
  notes: string
  vitalsId?: string
  prescriptionId?: string
  labOrderIds: string[]
  followUpDate?: string
  createdAt: string
  doctor?: Doctor
}

export interface Medicine {
  name: string
  dosage: string
  frequency: string
  duration: string
  instructions: string
}

export interface Prescription {
  id: string
  code: string
  patientId: string
  doctorId: string
  appointmentId?: string
  diagnosis: string
  medicines: Medicine[]
  advice: string
  followUpDate?: string
  source: 'digital' | 'ocr'
  originalImage?: string
  ocrConfidence?: number
  createdAt: string
  patient?: Patient
  doctor?: Doctor
}

// ---------- Laboratory ----------
export interface LabParameter {
  name: string
  unit: string
  refLow?: number
  refHigh?: number
  /** For text results such as "Negative" */
  refText?: string
}

export interface LabTest {
  id: string
  code: string
  name: string
  category: string
  price: number
  sampleType: string
  turnaroundHours: number
  parameters: LabParameter[]
  isActive: boolean
}

export type ResultFlag = 'normal' | 'high' | 'low' | 'abnormal'

export interface LabResult {
  parameter: string
  value: string
  unit: string
  refRange: string
  flag: ResultFlag
}

export type LabOrderStatus = 'ordered' | 'sample_collected' | 'processing' | 'completed' | 'cancelled'

export interface FileRef {
  url: string
  name: string
  type: string
  size: number
}

export interface LabOrder {
  id: string
  code: string
  patientId: string
  doctorId?: string
  appointmentId?: string
  testId: string
  status: LabOrderStatus
  priority: 'routine' | 'urgent'
  notes: string
  orderedAt: string
  sampleCollectedAt?: string
  processingAt?: string
  completedAt?: string
  results?: LabResult[]
  remarks?: string
  reportFile?: FileRef
  technicianId?: string
  patient?: Patient
  doctor?: Doctor
  test?: LabTest
  technician?: User
}

// ---------- Billing ----------
export type InvoiceStatus = 'unpaid' | 'paid' | 'cancelled'
export type PaymentMethod = 'cash' | 'card' | 'upi' | 'online'
export type InvoiceItemCategory = 'consultation' | 'lab' | 'procedure' | 'medicine' | 'other'

export interface InvoiceItem {
  description: string
  category: InvoiceItemCategory
  quantity: number
  unitPrice: number
}

export interface Invoice {
  id: string
  code: string
  patientId: string
  appointmentId?: string
  items: InvoiceItem[]
  subtotal: number
  discount: number
  taxPercent: number
  tax: number
  total: number
  status: InvoiceStatus
  paymentMethod?: PaymentMethod
  transactionRef?: string
  paidAt?: string
  createdAt: string
  createdBy: string
  patient?: Patient
}

// ---------- Notifications & audit ----------
export type NotificationType = 'appointment' | 'prescription' | 'lab' | 'billing' | 'queue' | 'system'

export interface AppNotification {
  id: string
  userId: string
  type: NotificationType
  title: string
  message: string
  link?: string
  read: boolean
  createdAt: string
}

export interface AuditLog {
  id: string
  userId: string
  userName: string
  role: Role | 'system'
  action: string
  entity: string
  entityId?: string
  details: string
  createdAt: string
}

export interface ClinicSettings {
  clinicName: string
  tagline: string
  address: string
  phone: string
  email: string
  gstin: string
  taxPercent: number
  defaultSlotMinutes: number
  currency: string
}

// ---------- Patient self-care ----------
export type DoseSlot = 'morning' | 'afternoon' | 'night'

export interface MedicineIntake {
  id: string
  patientId: string
  prescriptionId: string
  medicine: string
  date: string
  slot: DoseSlot
  takenAt: string
}

// ---------- AI modules ----------
export type RiskLevel = 'low' | 'moderate' | 'high' | 'emergency'
export type Severity = 'mild' | 'moderate' | 'severe'

export interface SymptomCheckInput {
  symptoms: string[]
  text?: string
  age: number
  gender: Gender
  durationDays: number
  severity: Severity
}

export interface ConditionMatch {
  id: string
  name: string
  probability: number
  description: string
  specialist: string
  departmentId?: string
  urgency: 'self_care' | 'see_doctor' | 'urgent' | 'emergency'
  precautions: string[]
  matchedSymptoms: string[]
}

export interface SymptomCheckResult {
  id: string
  createdAt: string
  patientId?: string
  input: SymptomCheckInput
  detectedSymptoms: string[]
  conditions: ConditionMatch[]
  riskLevel: RiskLevel
  riskScore: number
  redFlags: string[]
  recommendedSpecialist: string
  recommendedDepartmentId?: string
  advice: string[]
  disclaimer: string
  engine: string
}

export interface OcrMedicine extends Medicine {
  confidence: number
  raw: string
}

export interface OcrResult {
  text: string
  confidence: number
  medicines: OcrMedicine[]
  detected: { patientName?: string; date?: string; diagnosis?: string; doctorName?: string; advice?: string }
  engine: string
  durationMs: number
}

// ---------- Auth ----------
export interface AuthResponse {
  token: string
  user: User
}

export interface Me {
  user: User
  patient?: Patient
  doctor?: Doctor
}

// ---------- Analytics ----------
export interface AdminOverview {
  totals: {
    patients: number
    doctors: number
    staff: number
    appointmentsToday: number
    appointmentsMonth: number
    revenueMonth: number
    revenueToday: number
    pendingLab: number
    unpaidInvoices: number
    unpaidAmount: number
    avgRating: number
  }
  appointmentsTrend: { date: string; booked: number; completed: number; cancelled: number }[]
  revenueByMonth: { month: string; revenue: number }[]
  departmentLoad: { department: string; count: number }[]
  statusBreakdown: { status: AppointmentStatus; count: number }[]
  topDoctors: { doctorId: string; name: string; specialization: string; appointments: number; rating: number; revenue: number }[]
  recentActivity: AuditLog[]
}

export interface DoctorOverview {
  today: { total: number; waiting: number; completed: number; remaining: number; inConsultation: number }
  weekTrend: { day: string; count: number }[]
  patientsSeen: number
  rating: number
  ratingCount: number
  pendingLabResults: number
  prescriptionsThisMonth: number
}

export interface ReceptionOverview {
  today: { total: number; checkedIn: number; waiting: number; completed: number; cancelled: number; noShow: number }
  revenueToday: number
  unpaidInvoices: number
  newPatientsToday: number
}

export interface LabOverview {
  byStatus: Record<LabOrderStatus, number>
  urgentPending: number
  completedToday: number
  avgTurnaroundHours: number
  byCategory: { category: string; count: number }[]
}

export interface QueueEntry {
  appointmentId: string
  token: number
  patientName: string
  checkedInAt?: string
  status: AppointmentStatus
  type: AppointmentType
}

export interface DoctorQueue {
  doctorId: string
  doctorName: string
  specialization: string
  room: string
  nowServing: QueueEntry | null
  waiting: QueueEntry[]
  completedCount: number
}

export interface PrescriptionVerification {
  valid: boolean
  code: string
  issuedAt: string
  doctorName: string
  doctorQualification: string
  registrationNo: string
  patientInitials: string
  diagnosis: string
  medicines: { name: string; dosage: string; frequency: string; duration: string }[]
  clinicName: string
}

export interface PatientRecord {
  patient: Patient
  vitals: Vitals[]
  consultations: Consultation[]
  prescriptions: Prescription[]
  labOrders: LabOrder[]
  appointments: Appointment[]
}
