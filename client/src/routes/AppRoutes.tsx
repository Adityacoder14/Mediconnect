/**
 * Every URL in the app and the page it shows.
 * Pages are lazy-loaded: the browser downloads a page's code only when it is opened.
 */
import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { PageLoader } from '@/components/ui/Spinner'
import { GuestRoute, ProtectedRoute } from './ProtectedRoute'

// Public
const Landing = lazy(() => import('@/pages/public/Landing'))
const Login = lazy(() => import('@/pages/public/Login'))
const Register = lazy(() => import('@/pages/public/Register'))
const ForgotPassword = lazy(() => import('@/pages/public/ForgotPassword'))
const ResetPassword = lazy(() => import('@/pages/public/ResetPassword'))
const VerifyPrescription = lazy(() => import('@/pages/public/VerifyPrescription'))
const QueueDisplay = lazy(() => import('@/pages/public/QueueDisplay'))
const NotFound = lazy(() => import('@/pages/public/NotFound'))
const Unauthorized = lazy(() => import('@/pages/public/Unauthorized'))

// Shared (any logged-in role)
const Profile = lazy(() => import('@/pages/shared/Profile'))
const Notifications = lazy(() => import('@/pages/shared/Notifications'))

// Patient
const PatientDashboard = lazy(() => import('@/pages/patient/PatientDashboard'))
const BookAppointment = lazy(() => import('@/pages/patient/BookAppointment'))
const MyAppointments = lazy(() => import('@/pages/patient/MyAppointments'))
const SymptomChecker = lazy(() => import('@/pages/patient/SymptomChecker'))
const MedicalRecords = lazy(() => import('@/pages/patient/MedicalRecords'))
const PatientPrescriptions = lazy(() => import('@/pages/patient/PatientPrescriptions'))
const LabReports = lazy(() => import('@/pages/patient/LabReports'))
const MedicineSchedule = lazy(() => import('@/pages/patient/MedicineSchedule'))
const HealthTracker = lazy(() => import('@/pages/patient/HealthTracker'))
const Bills = lazy(() => import('@/pages/patient/Bills'))

// Doctor
const DoctorDashboard = lazy(() => import('@/pages/doctor/DoctorDashboard'))
const DoctorAppointments = lazy(() => import('@/pages/doctor/DoctorAppointments'))
const Consultation = lazy(() => import('@/pages/doctor/Consultation'))
const DoctorPatients = lazy(() => import('@/pages/doctor/DoctorPatients'))
const PatientDetail = lazy(() => import('@/pages/doctor/PatientDetail'))
const DoctorPrescriptions = lazy(() => import('@/pages/doctor/DoctorPrescriptions'))
const NewPrescription = lazy(() => import('@/pages/doctor/NewPrescription'))
const PrescriptionOcr = lazy(() => import('@/pages/doctor/PrescriptionOcr'))
const LabResults = lazy(() => import('@/pages/doctor/LabResults'))
const Schedule = lazy(() => import('@/pages/doctor/Schedule'))

// Receptionist
const ReceptionDashboard = lazy(() => import('@/pages/reception/ReceptionDashboard'))
const ReceptionAppointments = lazy(() => import('@/pages/reception/ReceptionAppointments'))
const LiveQueue = lazy(() => import('@/pages/reception/LiveQueue'))
const ReceptionPatients = lazy(() => import('@/pages/reception/ReceptionPatients'))
const Billing = lazy(() => import('@/pages/reception/Billing'))

// Lab
const LabDashboard = lazy(() => import('@/pages/lab/LabDashboard'))
const LabOrders = lazy(() => import('@/pages/lab/LabOrders'))
const LabTests = lazy(() => import('@/pages/lab/LabTests'))

// Admin
const AdminDashboard = lazy(() => import('@/pages/admin/AdminDashboard'))
const Users = lazy(() => import('@/pages/admin/Users'))
const Doctors = lazy(() => import('@/pages/admin/Doctors'))
const Departments = lazy(() => import('@/pages/admin/Departments'))
const AdminAppointments = lazy(() => import('@/pages/admin/AdminAppointments'))
const AdminBilling = lazy(() => import('@/pages/admin/AdminBilling'))
const AuditLogs = lazy(() => import('@/pages/admin/AuditLogs'))
const Settings = lazy(() => import('@/pages/admin/Settings'))

export function AppRoutes() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/verify/:code" element={<VerifyPrescription />} />
        <Route path="/verify" element={<VerifyPrescription />} />
        <Route path="/queue-display" element={<QueueDisplay />} />
        <Route path="/unauthorized" element={<Unauthorized />} />

        <Route element={<GuestRoute />}>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
        </Route>

        {/* Pages every logged-in user can open */}
        <Route element={<ProtectedRoute />}>
          <Route element={<DashboardLayout />}>
            <Route path="/profile" element={<Profile />} />
            <Route path="/notifications" element={<Notifications />} />
          </Route>
        </Route>

        <Route element={<ProtectedRoute roles={['patient']} />}>
          <Route element={<DashboardLayout />}>
            <Route path="/patient" element={<PatientDashboard />} />
            <Route path="/patient/book" element={<BookAppointment />} />
            <Route path="/patient/appointments" element={<MyAppointments />} />
            <Route path="/patient/symptom-checker" element={<SymptomChecker />} />
            <Route path="/patient/records" element={<MedicalRecords />} />
            <Route path="/patient/prescriptions" element={<PatientPrescriptions />} />
            <Route path="/patient/lab-reports" element={<LabReports />} />
            <Route path="/patient/medicines" element={<MedicineSchedule />} />
            <Route path="/patient/health" element={<HealthTracker />} />
            <Route path="/patient/bills" element={<Bills />} />
          </Route>
        </Route>

        <Route element={<ProtectedRoute roles={['doctor']} />}>
          <Route element={<DashboardLayout />}>
            <Route path="/doctor" element={<DoctorDashboard />} />
            <Route path="/doctor/appointments" element={<DoctorAppointments />} />
            <Route path="/doctor/consultation/:appointmentId" element={<Consultation />} />
            <Route path="/doctor/patients" element={<DoctorPatients />} />
            <Route path="/doctor/patients/:patientId" element={<PatientDetail />} />
            <Route path="/doctor/prescriptions" element={<DoctorPrescriptions />} />
            <Route path="/doctor/prescriptions/new" element={<NewPrescription />} />
            <Route path="/doctor/ocr" element={<PrescriptionOcr />} />
            <Route path="/doctor/lab-results" element={<LabResults />} />
            <Route path="/doctor/schedule" element={<Schedule />} />
          </Route>
        </Route>

        <Route element={<ProtectedRoute roles={['receptionist']} />}>
          <Route element={<DashboardLayout />}>
            <Route path="/reception" element={<ReceptionDashboard />} />
            <Route path="/reception/appointments" element={<ReceptionAppointments />} />
            <Route path="/reception/queue" element={<LiveQueue />} />
            <Route path="/reception/patients" element={<ReceptionPatients />} />
            <Route path="/reception/billing" element={<Billing />} />
          </Route>
        </Route>

        <Route element={<ProtectedRoute roles={['lab']} />}>
          <Route element={<DashboardLayout />}>
            <Route path="/lab" element={<LabDashboard />} />
            <Route path="/lab/orders" element={<LabOrders />} />
            <Route path="/lab/tests" element={<LabTests />} />
          </Route>
        </Route>

        <Route element={<ProtectedRoute roles={['admin']} />}>
          <Route element={<DashboardLayout />}>
            <Route path="/admin" element={<AdminDashboard />} />
            <Route path="/admin/users" element={<Users />} />
            <Route path="/admin/doctors" element={<Doctors />} />
            <Route path="/admin/departments" element={<Departments />} />
            <Route path="/admin/appointments" element={<AdminAppointments />} />
            <Route path="/admin/billing" element={<AdminBilling />} />
            <Route path="/admin/lab-tests" element={<LabTests />} />
            <Route path="/admin/audit-logs" element={<AuditLogs />} />
            <Route path="/admin/settings" element={<Settings />} />
          </Route>
        </Route>

        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  )
}
