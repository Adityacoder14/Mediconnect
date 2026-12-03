import { Link } from 'react-router-dom'
import { Monitor, Users } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { PageHeader } from '@/components/ui/PageHeader'
import { PageLoader } from '@/components/ui/Spinner'
import { useApi } from '@/hooks/useApi'
import { useRealtime } from '@/hooks/useRealtime'
import { appointmentService } from '@/services/appointment.service'
import { timeAgo } from '@/utils/format'

export default function LiveQueue() {
  const { data, loading, reload } = useApi(() => appointmentService.queue(), [])
  useRealtime(['queue:updated', 'appointments:changed'], () => void reload(true))

  return (
    <div>
      <PageHeader
        title="Live queue"
        description="Who is with each doctor and who is waiting. Updates by itself when anyone checks in or a doctor calls the next patient."
        actions={
          <Link to="/queue-display" target="_blank">
            <Button variant="outline" icon={<Monitor className="h-4 w-4" />}>
              Open TV display
            </Button>
          </Link>
        }
      />
      {loading && !data ? (
        <PageLoader />
      ) : !data?.length ? (
        <Card>
          <EmptyState icon={<Users className="h-6 w-6" />} title="The queue is empty" description="Check patients in from the front desk to start the queue." />
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data.map((q) => (
            <Card key={q.doctorId} className="overflow-hidden">
              <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4 dark:border-night-700">
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white">{q.doctorName}</p>
                  <p className="text-sm text-slate-500">
                    {q.specialization}, room {q.room}
                  </p>
                </div>
                <span className="text-xs text-slate-500">{q.completedCount} seen</span>
              </div>
              <div className="bg-brand-950 px-5 py-4 text-white dark:bg-night-950">
                <p className="text-xs text-brand-200/80">Now serving</p>
                <p className="num text-4xl font-bold text-[#c8f5e9]">{q.nowServing?.token ?? '-'}</p>
                <p className="h-5 text-sm text-brand-100">{q.nowServing?.patientName}</p>
              </div>
              <ul className="divide-y divide-line dark:divide-night-700">
                {q.waiting.length === 0 && <li className="px-5 py-4 text-sm text-slate-500">No one waiting</li>}
                {q.waiting.map((w, i) => (
                  <li key={w.appointmentId} className="flex items-center gap-3 px-5 py-3">
                    <span className="num flex h-9 w-9 items-center justify-center rounded-lg bg-brand-50 font-bold text-brand-800 dark:bg-brand-500/15 dark:text-brand-200">{w.token}</span>
                    <span className="flex-1 text-sm font-medium text-slate-800 dark:text-slate-100">{w.patientName}</span>
                    <span className="text-xs text-slate-500">{i === 0 ? 'Next' : w.checkedInAt ? timeAgo(w.checkedInAt) : ''}</span>
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
