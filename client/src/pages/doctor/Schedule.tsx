import { useEffect, useState } from 'react'
import { format } from 'date-fns'
import { CalendarOff, Plus, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { SlotPicker } from '@/components/shared/SlotPicker'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { Select } from '@/components/ui/Field'
import { PageHeader } from '@/components/ui/PageHeader'
import { PageLoader } from '@/components/ui/Spinner'
import { Switch } from '@/components/ui/Switch'
import { WEEKDAYS } from '@/config/constants'
import { useApi } from '@/hooks/useApi'
import { doctorService } from '@/services/people.service'
import type { DayAvailability } from '@/types'
import { getErrorMessage } from '@/utils/errors'
import { formatDate, todayStr } from '@/utils/format'

export default function Schedule() {
  const { data: doctor, loading, setData } = useApi(() => doctorService.me(), [])
  const [availability, setAvailability] = useState<DayAvailability[]>([])
  const [slotMinutes, setSlotMinutes] = useState(20)
  const [videoConsult, setVideoConsult] = useState(true)
  const [leaves, setLeaves] = useState<string[]>([])
  const [newLeave, setNewLeave] = useState('')
  const [saving, setSaving] = useState(false)
  const [previewDate, setPreviewDate] = useState(todayStr())

  useEffect(() => {
    if (!doctor) return
    setAvailability(doctor.availability.map((d) => ({ ...d, sessions: d.sessions.map((s) => ({ ...s })) })))
    setSlotMinutes(doctor.slotMinutes)
    setVideoConsult(doctor.videoConsult)
    setLeaves(doctor.leaves)
  }, [doctor])

  if (loading || !doctor) return <PageLoader />

  const updateDay = (day: number, patch: Partial<DayAvailability>) => setAvailability((list) => list.map((d) => (d.day === day ? { ...d, ...patch } : d)))

  const save = async () => {
    setSaving(true)
    try {
      const updated = await doctorService.updateSchedule({ availability, slotMinutes, videoConsult, leaves })
      setData(updated)
      toast.success('Schedule saved. Patients now see the new times.')
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  // Monday first
  const ordered = [...availability].sort((a, b) => ((a.day + 6) % 7) - ((b.day + 6) % 7))

  return (
    <div>
      <PageHeader title="My schedule" description="Set your weekly consultation hours, slot length and days off. Booking pages update immediately." actions={<Button onClick={save} loading={saving}>Save schedule</Button>} />
      <div className="grid gap-6 xl:grid-cols-[1fr_400px]">
        <Card>
          <CardHeader title="Weekly hours" />
          <ul className="divide-y divide-line dark:divide-night-700">
            {ordered.map((d) => (
              <li key={d.day} className="flex flex-wrap items-start gap-4 px-5 py-4">
                <div className="w-36 pt-1.5">
                  <Switch checked={d.enabled} onChange={(v) => updateDay(d.day, { enabled: v, sessions: v && !d.sessions.length ? [{ start: '10:00', end: '13:00' }] : d.sessions })} label={WEEKDAYS[d.day]} />
                </div>
                <div className="flex-1 space-y-2">
                  {!d.enabled ? (
                    <p className="pt-1.5 text-sm text-slate-400">Not available</p>
                  ) : (
                    <>
                      {d.sessions.map((s, i) => (
                        <div key={i} className="flex flex-wrap items-center gap-2">
                          <input type="time" className="field num w-32 py-1.5" value={s.start} onChange={(e) => updateDay(d.day, { sessions: d.sessions.map((x, j) => (j === i ? { ...x, start: e.target.value } : x)) })} aria-label={`${WEEKDAYS[d.day]} session ${i + 1} start`} />
                          <span className="text-sm text-slate-500">to</span>
                          <input type="time" className="field num w-32 py-1.5" value={s.end} onChange={(e) => updateDay(d.day, { sessions: d.sessions.map((x, j) => (j === i ? { ...x, end: e.target.value } : x)) })} aria-label={`${WEEKDAYS[d.day]} session ${i + 1} end`} />
                          <Button variant="ghost" size="icon" aria-label="Remove session" onClick={() => updateDay(d.day, { sessions: d.sessions.filter((_, j) => j !== i) })}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      ))}
                      <button type="button" onClick={() => updateDay(d.day, { sessions: [...d.sessions, { start: '17:00', end: '19:00' }] })} className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline dark:text-brand-300">
                        <Plus className="h-3.5 w-3.5" /> Add session
                      </button>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </Card>
        <div className="space-y-6">
          <Card className="space-y-4 p-5">
            <Select
              label="Slot length"
              value={String(slotMinutes)}
              onChange={(e) => setSlotMinutes(Number(e.target.value))}
              options={[10, 15, 20, 30, 45].map((m) => ({ value: String(m), label: `${m} minutes per patient` }))}
            />
            <Switch checked={videoConsult} onChange={setVideoConsult} label="Offer video consultations" description="Patients can choose a video call when booking" />
          </Card>
          <Card>
            <CardHeader title="Days off" icon={<CalendarOff className="h-5 w-5" />} description="No bookings are allowed on these dates" />
            <div className="space-y-3 p-5">
              <div className="flex gap-2">
                <input type="date" className="field py-2" min={todayStr()} value={newLeave} onChange={(e) => setNewLeave(e.target.value)} aria-label="Leave date" />
                <Button
                  variant="outline"
                  disabled={!newLeave}
                  onClick={() => {
                    setLeaves((l) => [...new Set([...l, newLeave])].sort())
                    setNewLeave('')
                  }}
                >
                  Add
                </Button>
              </div>
              {leaves.filter((l) => l >= todayStr()).length === 0 ? (
                <p className="text-sm text-slate-500">No upcoming days off.</p>
              ) : (
                <ul className="space-y-1.5">
                  {leaves
                    .filter((l) => l >= todayStr())
                    .map((l) => (
                      <li key={l} className="flex items-center justify-between rounded-lg bg-paper px-3 py-2 text-sm dark:bg-night-900">
                        {formatDate(l)} ({format(new Date(l + 'T00:00'), 'EEEE')})
                        <button type="button" onClick={() => setLeaves((list) => list.filter((x) => x !== l))} aria-label={`Remove ${l}`} className="text-slate-400 hover:text-pulse-600">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </li>
                    ))}
                </ul>
              )}
            </div>
          </Card>
          <Card>
            <CardHeader title="What patients see" description="Saved schedule, live booking status" />
            <div className="p-4">
              <SlotPicker doctorId={doctor.id} date={previewDate} time="" days={7} onChange={(d) => setPreviewDate(d)} />
            </div>
          </Card>
        </div>
      </div>
    </div>
  )
}
