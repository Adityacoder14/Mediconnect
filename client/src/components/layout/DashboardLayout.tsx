import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Command, FlaskConical, LogOut, Menu, X } from 'lucide-react'
import { COMMON_NAV, NAV, ROLE_LABELS, type NavItem } from '@/config/constants'
import { env } from '@/config/env'
import { useAuth } from '@/context/AuthContext'
import { cn } from '@/utils/cn'
import { CommandPalette } from './CommandPalette'
import { EmergencyButton } from './EmergencyButton'
import { Logo } from './Logo'
import { NotificationBell } from './NotificationBell'
import { ThemeToggle } from './ThemeToggle'
import { UserMenu } from './UserMenu'

function SideLink({ item, onNavigate }: { item: NavItem; onNavigate: () => void }) {
  return (
    <NavLink
      to={item.to}
      end={item.end}
      onClick={onNavigate}
      className={({ isActive }) =>
        cn(
          'group flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors',
          isActive ? 'bg-white/12 text-white ring-1 ring-white/10' : 'text-brand-100/75 hover:bg-white/6 hover:text-white',
        )
      }
    >
      {({ isActive }) => (
        <>
          <item.icon className={cn('h-[18px] w-[18px] shrink-0', isActive ? 'text-brand-300' : 'text-brand-200/60 group-hover:text-brand-200')} />
          {item.label}
        </>
      )}
    </NavLink>
  )
}

/** The frame around every logged-in page: sidebar menu + top bar + page content */
export function DashboardLayout() {
  const { user, logout } = useAuth()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()

  useEffect(() => setMobileOpen(false), [location.pathname])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPaletteOpen((o) => !o)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  if (!user) return null
  const sections = NAV[user.role]

  const sidebar = (
    <div className="flex h-full flex-col bg-brand-950 dark:bg-night-950">
      <div className="flex h-16 items-center justify-between px-5">
        <Logo light />
        <button type="button" className="rounded-lg p-1.5 text-brand-200 hover:bg-white/10 lg:hidden" onClick={() => setMobileOpen(false)} aria-label="Close menu">
          <X className="h-5 w-5" />
        </button>
      </div>
      <div className="px-5 pb-3">
        <span className="inline-flex items-center rounded-full bg-white/8 px-2.5 py-1 text-xs font-medium text-brand-200">{ROLE_LABELS[user.role]} portal</span>
      </div>
      <nav className="scrollbar-thin flex-1 space-y-5 overflow-y-auto px-3 pb-4" aria-label="Main">
        {sections.map((section, i) => (
          <div key={i}>
            {section.title && <p className="mb-1.5 px-3 text-xs font-medium text-brand-200/50">{section.title}</p>}
            <div className="space-y-0.5">
              {section.items.map((item) => (
                <SideLink key={item.to} item={item} onNavigate={() => setMobileOpen(false)} />
              ))}
            </div>
          </div>
        ))}
        <div className="space-y-0.5 border-t border-white/8 pt-4">
          {COMMON_NAV.map((item) => (
            <SideLink key={item.to} item={item} onNavigate={() => setMobileOpen(false)} />
          ))}
        </div>
      </nav>
      <div className="border-t border-white/8 p-3">
        {env.useMock && (
          <p className="mb-2 flex items-center gap-2 rounded-xl bg-white/5 px-3 py-2 text-[11px] leading-snug text-brand-200/80">
            <FlaskConical className="h-3.5 w-3.5 shrink-0" /> Demo mode: data is saved in this browser.
          </p>
        )}
        <button
          type="button"
          onClick={async () => {
            await logout()
            navigate('/login')
          }}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-brand-100/75 hover:bg-white/6 hover:text-white"
        >
          <LogOut className="h-[18px] w-[18px]" /> Log out
        </button>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">{sidebar}</aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-brand-950/50" onClick={() => setMobileOpen(false)} aria-hidden />
          <aside className="relative h-full w-72 max-w-[85vw] shadow-2xl">{sidebar}</aside>
        </div>
      )}

      <div className="lg:pl-64">
        <header className="no-print sticky top-0 z-20 flex h-16 items-center gap-2 border-b border-line bg-white/85 px-4 backdrop-blur-md sm:px-6 dark:border-night-700 dark:bg-night-800/85">
          <button type="button" className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 lg:hidden dark:text-slate-300 dark:hover:bg-night-700" onClick={() => setMobileOpen(true)} aria-label="Open menu">
            <Menu className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className="hidden h-10 w-64 items-center gap-2 rounded-xl border border-line bg-paper px-3 text-sm text-slate-500 hover:border-brand-300 md:flex dark:border-night-600 dark:bg-night-900 dark:text-slate-400"
          >
            <Command className="h-4 w-4" />
            <span className="flex-1 text-left">Go to a page</span>
            <kbd className="rounded-md border border-line bg-white px-1.5 text-[10px] dark:border-night-600 dark:bg-night-800">Ctrl K</kbd>
          </button>
          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            {user.role === 'patient' && <EmergencyButton />}
            <ThemeToggle />
            <NotificationBell />
            <UserMenu />
          </div>
        </header>
        <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:py-8">
          <Outlet />
        </main>
      </div>
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  )
}
