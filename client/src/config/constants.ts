import {
  BarChart3,
  BellRing,
  Bot,
  Building2,
  CalendarDays,
  CalendarPlus,
  ClipboardList,
  FileText,
  FlaskConical,
  HeartPulse,
  LayoutDashboard,
  ListOrdered,
  Pill,
  Receipt,
  ScanText,
  ScrollText,
  Settings,
  Stethoscope,
  TestTubes,
  UserPlus,
  UserRound,
  Users,
  type LucideIcon,
} from 'lucide-react'
import type {
  AppointmentStatus,
  InvoiceStatus,
  LabOrderStatus,
  NotificationType,
  PaymentMethod,
  RiskLevel,
  Role,
} from '@/types'

export const APP_NAME = 'MediConnect'

export const ROLE_LABELS: Record<Role, string> = {
  patient: 'Patient',
  doctor: 'Doctor',
  receptionist: 'Receptionist',
  lab: 'Lab Staff',
  admin: 'Administrator',
}

/** Where each role lands after login */
export const ROLE_HOME: Record<Role, string> = {
  patient: '/patient',
  doctor: '/doctor',
  receptionist: '/reception',
  lab: '/lab',
  admin: '/admin',
}

export interface NavItem {
  label: string
  to: string
  icon: LucideIcon
  /** Exact match for the dashboard link so it is not active on every sub-page */
  end?: boolean
}

export interface NavSection {
  title?: string
  items: NavItem[]
}

/** Sidebar menu for every role */
export const NAV: Record<Role, NavSection[]> = {
  patient: [
    {
      items: [
        { label: 'Dashboard', to: '/patient', icon: LayoutDashboard, end: true },
        { label: 'Book appointment', to: '/patient/book', icon: CalendarPlus },
        { label: 'My appointments', to: '/patient/appointments', icon: CalendarDays },
        { label: 'AI symptom checker', to: '/patient/symptom-checker', icon: Bot },
      ],
    },
    {
      title: 'My health',
      items: [
        { label: 'Medical records', to: '/patient/records', icon: ClipboardList },
        { label: 'Prescriptions', to: '/patient/prescriptions', icon: FileText },
        { label: 'Lab reports', to: '/patient/lab-reports', icon: FlaskConical },
        { label: 'Medicine schedule', to: '/patient/medicines', icon: Pill },
        { label: 'Health tracker', to: '/patient/health', icon: HeartPulse },
        { label: 'Bills & payments', to: '/patient/bills', icon: Receipt },
      ],
    },
  ],
  doctor: [
    {
      items: [
        { label: 'Dashboard', to: '/doctor', icon: LayoutDashboard, end: true },
        { label: 'Appointments', to: '/doctor/appointments', icon: CalendarDays },
        { label: 'My patients', to: '/doctor/patients', icon: Users },
      ],
    },
    {
      title: 'Clinical',
      items: [
        { label: 'Prescriptions', to: '/doctor/prescriptions', icon: FileText },
        { label: 'Prescription OCR', to: '/doctor/ocr', icon: ScanText },
        { label: 'Lab results', to: '/doctor/lab-results', icon: FlaskConical },
        { label: 'My schedule', to: '/doctor/schedule', icon: CalendarPlus },
      ],
    },
  ],
  receptionist: [
    {
      items: [
        { label: 'Dashboard', to: '/reception', icon: LayoutDashboard, end: true },
        { label: 'Appointments', to: '/reception/appointments', icon: CalendarDays },
        { label: 'Live queue', to: '/reception/queue', icon: ListOrdered },
        { label: 'Patients', to: '/reception/patients', icon: UserPlus },
        { label: 'Billing', to: '/reception/billing', icon: Receipt },
      ],
    },
  ],
  lab: [
    {
      items: [
        { label: 'Dashboard', to: '/lab', icon: LayoutDashboard, end: true },
        { label: 'Test orders', to: '/lab/orders', icon: FlaskConical },
        { label: 'Test catalogue', to: '/lab/tests', icon: TestTubes },
      ],
    },
  ],
  admin: [
    {
      items: [
        { label: 'Dashboard', to: '/admin', icon: BarChart3, end: true },
        { label: 'Users', to: '/admin/users', icon: Users },
        { label: 'Doctors', to: '/admin/doctors', icon: Stethoscope },
        { label: 'Departments', to: '/admin/departments', icon: Building2 },
      ],
    },
    {
      title: 'Operations',
      items: [
        { label: 'Appointments', to: '/admin/appointments', icon: CalendarDays },
        { label: 'Billing & revenue', to: '/admin/billing', icon: Receipt },
        { label: 'Lab tests', to: '/admin/lab-tests', icon: TestTubes },
        { label: 'Audit logs', to: '/admin/audit-logs', icon: ScrollText },
        { label: 'Settings', to: '/admin/settings', icon: Settings },
      ],
    },
  ],
}

/** Links shown at the bottom of every sidebar */
export const COMMON_NAV: NavItem[] = [
  { label: 'Notifications', to: '/notifications', icon: BellRing },
  { label: 'My profile', to: '/profile', icon: UserRound },
]

export type Tone = 'neutral' | 'brand' | 'success' | 'warning' | 'danger' | 'info' | 'violet'

export const APPOINTMENT_STATUS: Record<AppointmentStatus, { label: string; tone: Tone }> = {
  confirmed: { label: 'Confirmed', tone: 'info' },
  checked_in: { label: 'Checked in', tone: 'violet' },
  in_consultation: { label: 'In consultation', tone: 'warning' },
  completed: { label: 'Completed', tone: 'success' },
  cancelled: { label: 'Cancelled', tone: 'danger' },
  no_show: { label: 'No-show', tone: 'neutral' },
}

export const LAB_STATUS: Record<LabOrderStatus, { label: string; tone: Tone }> = {
  ordered: { label: 'Ordered', tone: 'info' },
  sample_collected: { label: 'Sample collected', tone: 'violet' },
  processing: { label: 'Processing', tone: 'warning' },
  completed: { label: 'Report ready', tone: 'success' },
  cancelled: { label: 'Cancelled', tone: 'danger' },
}

export const INVOICE_STATUS: Record<InvoiceStatus, { label: string; tone: Tone }> = {
  unpaid: { label: 'Unpaid', tone: 'warning' },
  paid: { label: 'Paid', tone: 'success' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
}

export const RISK_LEVEL: Record<RiskLevel, { label: string; tone: Tone; description: string }> = {
  low: { label: 'Low risk', tone: 'success', description: 'Usually manageable with rest and home care. Book a visit if it lasts or worsens.' },
  moderate: { label: 'Moderate risk', tone: 'warning', description: 'See a doctor within the next 1 to 2 days.' },
  high: { label: 'High risk', tone: 'danger', description: 'See a doctor today. Do not wait for symptoms to worsen.' },
  emergency: { label: 'Emergency', tone: 'danger', description: 'Call 108 for an ambulance or go to the nearest emergency room now.' },
}

export const PAYMENT_METHODS: Record<PaymentMethod, string> = {
  cash: 'Cash',
  card: 'Card',
  upi: 'UPI',
  online: 'Online',
}

export const NOTIFICATION_LABELS: Record<NotificationType, string> = {
  appointment: 'Appointment',
  prescription: 'Prescription',
  lab: 'Lab',
  billing: 'Billing',
  queue: 'Queue',
  system: 'System',
}

export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']

export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

/** Common dosing patterns used in Indian prescriptions (morning-afternoon-night) */
export const FREQUENCIES = [
  '1-0-0 (Once daily, morning)',
  '0-0-1 (Once daily, night)',
  '1-0-1 (Twice daily)',
  '1-1-1 (Thrice daily)',
  '1-1-1-1 (Four times daily)',
  '0-1-0 (Once daily, afternoon)',
  'SOS (When needed)',
  'Once a week',
  'Apply twice daily',
  'Apply at night',
]

export const INSTRUCTIONS = ['After food', 'Before food', 'Empty stomach', 'At bedtime', 'With plenty of water', 'Apply on affected area']

export const EMERGENCY_NUMBERS = [
  { label: 'Ambulance', number: '108' },
  { label: 'National emergency', number: '112' },
  { label: 'Women helpline', number: '1091' },
  { label: 'Tele-MANAS mental health', number: '14416' },
]

export const DEMO_PASSWORD = 'Demo@123'

export const DEMO_ACCOUNTS: { role: Role; email: string; name: string }[] = [
  { role: 'patient', email: 'patient@mediconnect.demo', name: 'Rahul Verma' },
  { role: 'doctor', email: 'doctor@mediconnect.demo', name: 'Dr. Ananya Sharma' },
  { role: 'receptionist', email: 'reception@mediconnect.demo', name: 'Pooja Shinde' },
  { role: 'lab', email: 'lab@mediconnect.demo', name: 'Kiran More' },
  { role: 'admin', email: 'admin@mediconnect.demo', name: 'Nikhil Deshmukh' },
]
