import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Logo } from '@/components/layout/Logo'
import { ThemeToggle } from '@/components/layout/ThemeToggle'

/** Two-column frame used by login, register and password pages */
export function AuthShell({ title, subtitle, children, aside }: { title: string; subtitle?: ReactNode; children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[0.9fr_1.1fr]">
      <div className="relative hidden flex-col justify-between overflow-hidden bg-brand-950 p-10 text-white lg:flex">
        <Link to="/" aria-label="MediConnect home">
          <Logo light />
        </Link>
        <div>
          <svg viewBox="0 0 400 90" className="mb-8 h-16 w-full opacity-80" aria-hidden>
            <path d="M0 60 H120 L132 60 L140 30 L152 84 L164 14 L176 60 H400" fill="none" stroke="#6fc9b6" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray="1" className="animate-trace" />
          </svg>
          <p className="max-w-sm text-3xl leading-tight font-bold tracking-tight">Every visit, prescription and report, in one record.</p>
          {aside && <div className="mt-6">{aside}</div>}
        </div>
        <p className="text-xs text-brand-200/60">For emergencies call 108. MediConnect does not replace emergency care.</p>
      </div>
      <div className="flex flex-col">
        <div className="flex items-center justify-between p-4 sm:p-6">
          <Link to="/" className="lg:invisible" aria-label="MediConnect home">
            <Logo />
          </Link>
          <ThemeToggle />
        </div>
        <div className="flex flex-1 items-center justify-center px-4 pb-12 sm:px-6">
          <div className="w-full max-w-md">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">{title}</h1>
            {subtitle && <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>}
            <div className="mt-7">{children}</div>
          </div>
        </div>
      </div>
    </div>
  )
}
