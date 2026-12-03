import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Maximize, Video } from 'lucide-react'
import { Logo } from '@/components/layout/Logo'
import { useApi } from '@/hooks/useApi'
import { useClinicSettings } from '@/hooks/useClinicSettings'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { useRealtime } from '@/hooks/useRealtime'
import { appointmentService } from '@/services/appointment.service'

/** Full-screen board for the waiting-room TV. Updates live when reception checks someone in. */
export default function QueueDisplay() {
  useDocumentTitle('Waiting room')
  const settings = useClinicSettings()
  const { data, reload } = useApi(() => appointmentService.queue(), [])
  const [now, setNow] = useState(new Date())

  useRealtime(['queue:updated', 'appointments:changed'], () => void reload(true))
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000)
    const r = setInterval(() => void reload(true), 30000)
    return () => {
      clearInterval(t)
      clearInterval(r)
    }
  }, [reload])

  return (
    <div className="min-h-screen bg-brand-950 text-white">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 px-6 py-4 sm:px-10">
        <Link to="/">
          <Logo light />
        </Link>
        <p className="hidden text-lg font-semibold text-brand-100 md:block">{settings.clinicName}</p>
        <div className="flex items-center gap-4">
          <p className="num text-3xl font-semibold text-[#c8f5e9]">{now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</p>
          <button type="button" onClick={() => void document.documentElement.requestFullscreen?.()} className="rounded-xl p-2 text-brand-200 hover:bg-white/10" aria-label="Full screen">
            <Maximize className="h-5 w-5" />
          </button>
        </div>
      </header>
      <main className="p-6 sm:p-10">
        {!data?.length ? (
          <p className="py-24 text-center text-2xl text-brand-200/80">No patients in the queue right now.</p>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
            {data.map((q) => (
              <section key={q.doctorId} className="rounded-3xl bg-white/5 p-6 ring-1 ring-white/10">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-semibold">{q.doctorName}</h2>
                    <p className="text-sm text-brand-200/80">{q.specialization}</p>
                  </div>
                  <span className="rounded-xl bg-white/10 px-3 py-1.5 text-sm font-semibold">Room {q.room}</span>
                </div>
                <div className="mt-6">
                  <p className="text-sm text-brand-200/80">Now serving</p>
                  <p className="num text-7xl font-bold text-[#c8f5e9]">{q.nowServing ? q.nowServing.token : '-'}</p>
                  <p className="mt-1 h-6 text-lg text-brand-100">{q.nowServing?.patientName}</p>
                </div>
                <div className="mt-6 border-t border-white/10 pt-4">
                  <p className="text-sm text-brand-200/80">Next</p>
                  {q.waiting.length ? (
                    <ul className="mt-2 flex flex-wrap gap-2">
                      {q.waiting.slice(0, 6).map((w) => (
                        <li key={w.appointmentId} className="num inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-2 text-lg font-semibold">
                          {w.token}
                          {w.type === 'video' && <Video className="h-4 w-4 text-brand-300" aria-label="Video" />}
                          <span className="text-sm font-normal text-brand-100/80">{w.patientName}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-brand-200/70">No one waiting</p>
                  )}
                </div>
              </section>
            ))}
          </div>
        )}
      </main>
    </div>
  )
}
