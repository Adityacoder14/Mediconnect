import { Link } from 'react-router-dom'
import {
  Bot,
  CalendarCheck,
  ClipboardList,
  FlaskConical,
  Receipt,
  ScanText,
  ShieldCheck,
  Stethoscope,
  UserRound,
  Users,
} from 'lucide-react'
import { DepartmentIcon } from '@/components/shared/DepartmentIcon'
import { Logo } from '@/components/layout/Logo'
import { ThemeToggle } from '@/components/layout/ThemeToggle'
import { Button } from '@/components/ui/Button'
import { ROLE_HOME } from '@/config/constants'
import { useAuth } from '@/context/AuthContext'
import { useApi } from '@/hooks/useApi'
import { useClinicSettings } from '@/hooks/useClinicSettings'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { useRealtime } from '@/hooks/useRealtime'
import { appointmentService } from '@/services/appointment.service'
import { settingsService } from '@/services/misc.service'
import { departmentService } from '@/services/people.service'

const PORTALS = [
  { icon: UserRound, role: 'Patients', points: ['Book visits and video consultations', 'See prescriptions, lab reports and bills', 'Check symptoms with AI before booking'] },
  { icon: Stethoscope, role: 'Doctors', points: ['Live queue with token numbers', 'Full medical history in one screen', 'Write or scan prescriptions'] },
  { icon: Users, role: 'Receptionists', points: ['Register walk-ins and check them in', 'Book, move or cancel appointments', 'Create bills and record payments'] },
  { icon: FlaskConical, role: 'Lab staff', points: ['Work through test orders by priority', 'Enter results with automatic flags', 'Upload report files for patients'] },
  { icon: ShieldCheck, role: 'Administrators', points: ['Analytics for visits and revenue', 'Manage users, doctors and departments', 'Audit log of every important action'] },
]

const FLOW = [
  { icon: CalendarCheck, title: 'Book', text: 'The patient picks a doctor and a free slot, online or at the desk.' },
  { icon: ClipboardList, title: 'Check in', text: 'Reception checks the patient in and a token number joins the live queue.' },
  { icon: Stethoscope, title: 'Consult', text: 'The doctor sees past visits, records vitals and writes the prescription.' },
  { icon: FlaskConical, title: 'Tests', text: 'Lab orders reach the lab instantly; results come back with flags.' },
  { icon: Receipt, title: 'Pay', text: 'The bill is generated automatically and can be paid at the desk or online.' },
]

function LiveMonitor() {
  const { data: queues, reload } = useApi(() => appointmentService.queue(), [])
  useRealtime(['queue:updated'], () => void reload(true))
  const busiest = queues?.slice().sort((a, b) => b.waiting.length - a.waiting.length)[0]
  const waiting = queues?.reduce((s, q) => s + q.waiting.length, 0) ?? 0
  const seen = queues?.reduce((s, q) => s + q.completedCount, 0) ?? 0

  return (
    <div className="relative overflow-hidden rounded-3xl bg-brand-950 p-6 text-white shadow-2xl shadow-brand-950/30 ring-1 ring-brand-800 sm:p-7">
      <div className="flex items-center justify-between text-xs text-brand-200/80">
        <span>Today at the clinic</span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 animate-blip rounded-full bg-brand-300" /> Live
        </span>
      </div>
      <svg viewBox="0 0 400 90" className="mt-4 h-20 w-full" aria-hidden>
        <path
          d="M0 60 H90 L102 60 L110 30 L122 84 L134 14 L146 60 H230 L242 60 L250 36 L262 80 L274 22 L286 60 H400"
          fill="none"
          stroke="#6fc9b6"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          pathLength={1}
          strokeDasharray="1"
          className="animate-trace"
        />
      </svg>
      <div className="mt-2 grid grid-cols-3 gap-4 border-t border-white/10 pt-5">
        <div>
          <p className="text-xs text-brand-200/80">Now serving</p>
          <p className="num mt-1 text-4xl font-semibold text-[#c8f5e9]">{busiest?.nowServing?.token ?? busiest?.waiting[0]?.token ?? '-'}</p>
          <p className="mt-1 truncate text-xs text-brand-200/70">{busiest ? `${busiest.doctorName}, room ${busiest.room}` : 'Opening soon'}</p>
        </div>
        <div>
          <p className="text-xs text-brand-200/80">Waiting</p>
          <p className="num mt-1 text-4xl font-semibold text-[#c8f5e9]">{waiting}</p>
          <p className="mt-1 text-xs text-brand-200/70">across {queues?.length ?? 0} doctors</p>
        </div>
        <div>
          <p className="text-xs text-brand-200/80">Seen today</p>
          <p className="num mt-1 text-4xl font-semibold text-[#c8f5e9]">{seen}</p>
          <p className="mt-1 text-xs text-brand-200/70">consultations</p>
        </div>
      </div>
      <Link to="/queue-display" className="mt-5 inline-block text-xs font-semibold text-brand-300 hover:text-brand-200 hover:underline">
        Open the waiting-room display
      </Link>
    </div>
  )
}

export default function Landing() {
  useDocumentTitle('')
  const { user } = useAuth()
  const settings = useClinicSettings()
  const { data: departments } = useApi(() => departmentService.list(), [])
  const { data: stats } = useApi(() => settingsService.publicStats(), [])

  return (
    <div className="min-h-screen bg-paper dark:bg-night-900">
      <header className="mx-auto flex h-18 max-w-7xl items-center justify-between px-4 py-4 sm:px-6">
        <Logo />
        <nav className="flex items-center gap-1 sm:gap-2" aria-label="Main">
          <a href="#portals" className="hidden rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 md:block dark:text-slate-300">
            Portals
          </a>
          <a href="#ai" className="hidden rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 md:block dark:text-slate-300">
            AI modules
          </a>
          <Link to="/verify" className="hidden rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 md:block dark:text-slate-300">
            Verify a prescription
          </Link>
          <ThemeToggle />
          {user ? (
            <Link to={ROLE_HOME[user.role]}>
              <Button size="sm">Open dashboard</Button>
            </Link>
          ) : (
            <Link to="/login">
              <Button size="sm" variant="outline">
                Sign in
              </Button>
            </Link>
          )}
        </nav>
      </header>

      <main>
        {/* Hero */}
        <section className="mx-auto grid max-w-7xl items-center gap-12 px-4 pt-8 pb-16 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:pt-14 lg:pb-24">
          <div>
            <h1 className="max-w-xl text-[42px] leading-[1.02] font-extrabold tracking-[-0.035em] text-brand-950 sm:text-6xl dark:text-white">
              Your clinic, without the paper.
            </h1>
            <p className="mt-6 max-w-lg text-lg leading-relaxed text-slate-600 dark:text-slate-300">
              MediConnect runs appointments, medical records, prescriptions, lab reports and billing in one place, with an AI symptom checker and a
              prescription reader built in.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to={user ? ROLE_HOME[user.role] : '/register'}>
                <Button size="lg">{user ? 'Go to my dashboard' : 'Book an appointment'}</Button>
              </Link>
              {!user && (
                <Link to="/login">
                  <Button size="lg" variant="outline">
                    Sign in
                  </Button>
                </Link>
              )}
            </div>
            {stats && (
              <dl className="mt-10 flex flex-wrap gap-x-10 gap-y-4">
                <div>
                  <dt className="text-sm text-slate-500">Doctors</dt>
                  <dd className="num text-2xl font-bold text-slate-900 dark:text-white">{stats.doctors}</dd>
                </div>
                <div>
                  <dt className="text-sm text-slate-500">Departments</dt>
                  <dd className="num text-2xl font-bold text-slate-900 dark:text-white">{stats.departments}</dd>
                </div>
                <div>
                  <dt className="text-sm text-slate-500">Consultations recorded</dt>
                  <dd className="num text-2xl font-bold text-slate-900 dark:text-white">{stats.consultations.toLocaleString('en-IN')}</dd>
                </div>
              </dl>
            )}
          </div>
          <LiveMonitor />
        </section>

        {/* Portals */}
        <section id="portals" className="border-y border-line bg-white py-16 dark:border-night-700 dark:bg-night-800">
          <div className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 lg:grid-cols-[0.8fr_1.2fr]">
            <div>
              <h2 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">Five portals, one patient record</h2>
              <p className="mt-3 text-slate-600 dark:text-slate-300">
                Every role signs in to its own workspace. They all read and write the same record, so a lab result or a payment shows up for
                everyone the moment it happens.
              </p>
            </div>
            <ul className="divide-y divide-line dark:divide-night-700">
              {PORTALS.map((p) => (
                <li key={p.role} className="grid gap-3 py-5 sm:grid-cols-[200px_1fr]">
                  <p className="flex items-center gap-3 font-semibold text-slate-900 dark:text-white">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
                      <p.icon className="h-5 w-5" />
                    </span>
                    {p.role}
                  </p>
                  <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">{p.points.join('. ')}.</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* AI */}
        <section id="ai" className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <h2 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">Two AI assistants</h2>
          <p className="mt-3 max-w-2xl text-slate-600 dark:text-slate-300">They suggest; doctors decide. Every AI output is shown with its confidence and can be corrected before it is saved.</p>
          <div className="mt-8 grid gap-6 lg:grid-cols-2">
            <div className="card p-6">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-950 text-brand-300">
                  <Bot className="h-5 w-5" />
                </span>
                <h3 className="text-lg font-semibold text-slate-900 dark:text-white">Symptom checker</h3>
              </div>
              <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
                Patients describe how they feel. The model suggests likely conditions, a risk level, the right specialist and first-aid precautions,
                and the result travels with the booking to the doctor.
              </p>
              <div className="mt-5 space-y-2 rounded-2xl bg-paper p-4 text-sm dark:bg-night-900">
                <p className="text-xs text-slate-500">Fever, body ache, pain behind the eyes, rash for 3 days</p>
                {[
                  ['Dengue fever', 71],
                  ['Influenza (flu)', 17],
                  ['Malaria', 8],
                ].map(([name, p]) => (
                  <div key={name as string} className="flex items-center gap-3">
                    <span className="w-32 shrink-0 font-medium text-slate-800 dark:text-slate-100">{name}</span>
                    <span className="h-2 flex-1 rounded-full bg-brand-100 dark:bg-brand-500/15">
                      <span className="block h-2 rounded-full bg-brand-600 dark:bg-brand-400" style={{ width: `${p}%` }} />
                    </span>
                    <span className="num w-9 text-right text-xs text-slate-500">{p}%</span>
                  </div>
                ))}
                <p className="pt-1 text-xs font-semibold text-pulse-600">High risk: see a general physician today</p>
              </div>
            </div>
            <div className="card p-6">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-950 text-brand-300">
                  <ScanText className="h-5 w-5" />
                </span>
                <h3 className="text-lg font-semibold text-slate-900 dark:text-white">Prescription reader (OCR)</h3>
              </div>
              <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
                Doctors photograph an old paper prescription. OCR reads it and turns each line into medicine, dose, frequency and duration that can be
                edited and saved to the patient's record.
              </p>
              <div className="mt-5 grid gap-3 rounded-2xl bg-paper p-4 text-sm sm:grid-cols-2 dark:bg-night-900">
                <p className="font-serif text-base text-slate-700 italic dark:text-slate-300">Tab. Paracetamo1 650mg 1-1-1 x 5 days</p>
                <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                  <dt className="text-slate-500">Medicine</dt>
                  <dd className="font-semibold">Paracetamol</dd>
                  <dt className="text-slate-500">Dose</dt>
                  <dd className="font-semibold">650 mg</dd>
                  <dt className="text-slate-500">When</dt>
                  <dd className="font-semibold">Thrice daily</dd>
                  <dt className="text-slate-500">For</dt>
                  <dd className="font-semibold">5 days</dd>
                </dl>
              </div>
            </div>
          </div>
        </section>

        {/* Flow */}
        <section className="border-t border-line bg-white py-16 dark:border-night-700 dark:bg-night-800">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <h2 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">A visit, start to finish</h2>
            <ol className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-5">
              {FLOW.map((step, i) => (
                <li key={step.title} className="relative">
                  <span className="num text-sm font-bold text-brand-600 dark:text-brand-300">Step {i + 1}</span>
                  <p className="mt-2 flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
                    <step.icon className="h-4 w-4 text-brand-600 dark:text-brand-300" /> {step.title}
                  </p>
                  <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">{step.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Departments */}
        {departments && (
          <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
            <h2 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">Departments</h2>
            <ul className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-7">
              {departments
                .filter((d) => d.isActive)
                .map((d) => (
                  <li key={d.id} className="flex items-center gap-2.5 rounded-xl border border-line bg-white px-3 py-3 text-sm font-medium text-slate-800 dark:border-night-700 dark:bg-night-800 dark:text-slate-100">
                    <DepartmentIcon name={d.icon} className="h-4 w-4 shrink-0 text-brand-600 dark:text-brand-300" />
                    <span className="truncate">{d.name}</span>
                  </li>
                ))}
            </ul>
          </section>
        )}
      </main>

      <footer className="border-t border-line bg-brand-950 text-brand-100/80 dark:border-night-700 dark:bg-night-950">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 text-sm sm:px-6 md:grid-cols-3">
          <div>
            <Logo light />
            <p className="mt-3 max-w-xs">{settings.tagline}.</p>
          </div>
          <div>
            <p className="font-semibold text-white">Visit us</p>
            <p className="mt-2">{settings.address}</p>
            <p className="mt-1">
              {settings.phone}, {settings.email}
            </p>
          </div>
          <div>
            <p className="font-semibold text-white">Quick links</p>
            <ul className="mt-2 space-y-1.5">
              <li>
                <Link to="/verify" className="hover:text-white hover:underline">
                  Verify a prescription
                </Link>
              </li>
              <li>
                <Link to="/queue-display" className="hover:text-white hover:underline">
                  Waiting-room display
                </Link>
              </li>
              <li>
                <Link to="/login" className="hover:text-white hover:underline">
                  Staff and patient sign in
                </Link>
              </li>
            </ul>
          </div>
        </div>
        <p className="border-t border-white/10 px-4 py-4 text-center text-xs text-brand-200/60">
          MediConnect, a MERN stack healthcare management project. The AI tools give suggestions, not diagnoses. In an emergency call 108.
        </p>
      </footer>
    </div>
  )
}
