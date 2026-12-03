import { useState } from 'react'
import { Link } from 'react-router-dom'
import { format } from 'date-fns'
import { CalendarPlus, LogIn, Monitor, ReceiptText, UserPlus, Video } from 'lucide-react'
import toast from 'react-hot-toast'
import { BookForPatientModal } from '@/components/shared/BookForPatientModal'
import { CreateInvoiceModal } from '@/components/shared/CreateInvoiceModal'
import { InvoiceModal } from '@/components/shared/InvoiceModal'
import { RegisterPatientModal } from '@/components/shared/RegisterPatientModal'
import { Avatar } from '@/components/ui/Avatar'
import { AppointmentStatusBadge, Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { MonitorStrip } from '@/components/ui/MonitorStrip'
import { PageHeader } from '@/components/ui/PageHeader'
import { SearchInput } from '@/components/ui/SearchInput'
import { useApi } from '@/hooks/useApi'
import { useRealtime } from '@/hooks/useRealtime'
import { appointmentService } from '@/services/appointment.service'
import { billingService } from '@/services/billing.service'
import { analyticsService } from '@/services/misc.service'
import type { Appointment, Invoice } from '@/types'
import { cn } from '@/utils/cn'
import { getErrorMessage } from '@/utils/errors'
import { formatCurrency, formatTime, todayStr } from '@/utils/format'

export default function ReceptionDashboard() {
  const today = useApi(() => appointmentService.list({ date: todayStr(), sort: 'asc' }), [])
  const stats = useApi(() => analyticsService.reception(), [])
  const unpaid = useApi(() => billingService.list({ status: 'unpaid' }), [])
  const [q, setQ] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const [registerOpen, setRegisterOpen] = useState(false)
  const [bookOpen, setBookOpen] = useState(false)
  const [billOpen, setBillOpen] = useState(false)
  const [invoice, setInvoice] = useState<Invoice | null>(null)

  const refresh = () => {
    void today.reload(true)
    void stats.reload(true)
    void unpaid.reload(true)
  }
  useRealtime(['appointments:changed', 'queue:updated', 'invoices:changed'], refresh)

  const s = stats.data
  const list = (today.data ?? []).filter((a) => a.status !== 'cancelled' && (!q || a.patient?.user?.name.toLowerCase().includes(q.toLowerCase()) || a.patient?.code.toLowerCase().includes(q.toLowerCase()) || a.code.toLowerCase().includes(q.toLowerCase())))
  const arriving = list.filter((a) => a.status === 'confirmed')
  const others = list.filter((a) => a.status !== 'confirmed')

  const checkIn = async (a: Appointment) => {
    setBusy(a.id)
    try {
      const updated = await appointmentService.setStatus(a.id, 'checked_in')
      toast.success(`${a.patient?.user?.name} checked in. Token ${updated.tokenNumber} for ${a.doctor?.user?.name}.`, { duration: 5000 })
      refresh()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setBusy(null)
    }
  }

  const noShow = async (a: Appointment) => {
    try {
      await appointmentService.setStatus(a.id, 'no_show')
      toast.success('Marked as no-show')
      refresh()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Front desk"
        description={format(new Date(), 'EEEE, d MMMM yyyy')}
        actions={
          <>
            <Button variant="outline" icon={<UserPlus className="h-4 w-4" />} onClick={() => setRegisterOpen(true)}>
              Register patient
            </Button>
            <Button variant="outline" icon={<ReceiptText className="h-4 w-4" />} onClick={() => setBillOpen(true)}>
              New bill
            </Button>
            <Button icon={<CalendarPlus className="h-4 w-4" />} onClick={() => setBookOpen(true)}>
              Book appointment
            </Button>
          </>
        }
      />

      <MonitorStrip
        title="Today at the desk"
        loading={stats.loading && !s}
        readings={[
          { label: 'Appointments', value: s?.today.total ?? 0, sub: `${s?.today.cancelled ?? 0} cancelled, ${s?.today.noShow ?? 0} no-show` },
          { label: 'Waiting now', value: s?.today.waiting ?? 0, sub: `${s?.today.checkedIn ?? 0} checked in so far` },
          { label: 'Collected today', value: formatCurrency(s?.revenueToday ?? 0), sub: `${s?.newPatientsToday ?? 0} new patient(s)` },
          { label: 'Bills to collect', value: s?.unpaidInvoices ?? 0, sub: formatCurrency(unpaid.data?.reduce((t, i) => t + i.total, 0) ?? 0), tone: (s?.unpaidInvoices ?? 0) > 0 ? 'alert' : 'normal' },
        ]}
      />

      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <Card>
          <CardHeader
            title="Today's patients"
            description="Check patients in as they arrive. They get a token number and join the doctor's queue."
            action={
              <Link to="/queue-display" target="_blank">
                <Button variant="ghost" size="sm" icon={<Monitor className="h-4 w-4" />}>
                  TV display
                </Button>
              </Link>
            }
          />
          <div className="border-b border-line px-5 py-3 dark:border-night-700">
            <SearchInput value={q} onChange={setQ} placeholder="Find by name, patient ID or booking ID" />
          </div>
          {list.length === 0 ? (
            <EmptyState title={q ? 'No match' : 'No appointments today'} />
          ) : (
            <ul className="divide-y divide-line dark:divide-night-700">
              {[...arriving, ...others].map((a) => (
                <li key={a.id} className={cn('flex flex-wrap items-center gap-3 px-5 py-3.5', a.status === 'completed' && 'opacity-60')}>
                  <span className="num w-16 shrink-0 text-sm font-semibold text-slate-800 dark:text-slate-100">{formatTime(a.time)}</span>
                  <Avatar name={a.patient?.user?.name ?? ''} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold text-slate-900 dark:text-white">{a.patient?.user?.name}</span>
                    <span className="block truncate text-xs text-slate-500">
                      {a.patient?.code}, {a.doctor?.user?.name}, room {a.doctor?.room}
                    </span>
                  </span>
                  {a.type === 'video' && (
                    <Badge tone="brand">
                      <Video className="h-3 w-3" /> Video
                    </Badge>
                  )}
                  {a.tokenNumber && a.status !== 'confirmed' && <span className="num rounded-lg bg-brand-950 px-2 py-1 text-xs font-bold text-[#c8f5e9]">Token {a.tokenNumber}</span>}
                  <AppointmentStatusBadge status={a.status} />
                  {a.status === 'confirmed' && a.type === 'in_person' && (
                    <div className="flex gap-1">
                      <Button size="sm" icon={<LogIn className="h-4 w-4" />} loading={busy === a.id} onClick={() => void checkIn(a)}>
                        Check in
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => void noShow(a)}>
                        No-show
                      </Button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="h-fit">
          <CardHeader title="Bills to collect" description="Generated after consultations" action={<Link to="/reception/billing" className="text-sm font-semibold text-brand-700 hover:underline dark:text-brand-300">All bills</Link>} />
          {unpaid.data?.length ? (
            <ul className="divide-y divide-line dark:divide-night-700">
              {unpaid.data.slice(0, 8).map((inv) => (
                <li key={inv.id}>
                  <button type="button" onClick={() => setInvoice(inv)} className="flex w-full items-center gap-3 px-5 py-3 text-left hover:bg-slate-50 dark:hover:bg-night-700/50">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-slate-900 dark:text-white">{inv.patient?.user?.name}</span>
                      <span className="num block text-xs text-slate-500">{inv.code}</span>
                    </span>
                    <span className="num font-semibold">{formatCurrency(inv.total)}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="All bills collected" />
          )}
        </Card>
      </div>

      <RegisterPatientModal open={registerOpen} onClose={() => setRegisterOpen(false)} onCreated={() => void stats.reload(true)} />
      {bookOpen && <BookForPatientModal open onClose={() => setBookOpen(false)} onBooked={refresh} />}
      <CreateInvoiceModal open={billOpen} onClose={() => setBillOpen(false)} onCreated={(inv) => { refresh(); setInvoice(inv) }} />
      {invoice && <InvoiceModal invoice={invoice} mode="staff" onClose={() => setInvoice(null)} onChanged={(inv) => { setInvoice(inv); refresh() }} />}
    </div>
  )
}
