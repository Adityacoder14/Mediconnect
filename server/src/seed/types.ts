import type {
  Appointment,
  AppNotification,
  AuditLog,
  ClinicSettings,
  Consultation,
  Department,
  Doctor,
  Invoice,
  LabOrder,
  LabTest,
  MedicineIntake,
  Patient,
  Prescription,
  SymptomCheckResult,
  User,
  Vitals,
} from '../shared/types.js'

export interface StoredUser extends User {
  passwordHash: string
}

/** Everything the demo generator produces, one array per MongoDB collection */
export interface SeedDb {
  users: StoredUser[]
  departments: Department[]
  doctors: Doctor[]
  patients: Patient[]
  appointments: Appointment[]
  consultations: Consultation[]
  vitals: Vitals[]
  prescriptions: Prescription[]
  labTests: LabTest[]
  labOrders: LabOrder[]
  invoices: Invoice[]
  notifications: AppNotification[]
  auditLogs: AuditLog[]
  symptomChecks: SymptomCheckResult[]
  medicineIntakes: MedicineIntake[]
  settings: ClinicSettings
  counters: Record<string, number>
}
