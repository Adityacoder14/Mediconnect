import { useEffect, useMemo, useState } from 'react'
import { addDays, format, parseISO } from 'date-fns'
import { BellRing, Check, Moon, Pill, Sun, Sunset } from 'lucide-react'
import toast from 'react-hot-toast'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { PageHeader } from '@/components/ui/PageHeader'
import { ProgressBar } from '@/components/ui/ProgressBar'
import { PageLoader } from '@/components/ui/Spinner'
import { useApi } from '@/hooks/useApi'
import { medicineIntakeService, prescriptionService } from '@/services/clinical.service'
import type { DoseSlot, Medicine, Prescription } from '@/types'
import { cn } from '@/utils/cn'
import { formatDate, todayStr } from '@/utils/format'
import { SLOT_INFO, dosePlan, durationDays, isMedicineActive, weeklyDue } from '@/utils/medicine'

interface Dose {
  rx: Prescription
  med: Medicine
  slot: DoseSlot
}

const SLOT_ICONS = { morning: Sun, afternoon: Sunset, night: Moon }

export default function MedicineSchedule() {
  const prescriptions = useApi(() => prescriptionService.list(), [])
  const from = format(addDays(new Date(), -6), 'yyyy-MM-dd')
  const intakes = useApi(() => medicineIntakeService.list(from, todayStr()), [])
  const [remindersOn, setRemindersOn] = useState(false)
  const today = todayStr()

  const { doses, asNeeded, active } = useMemo(() => {
    const now = new Date()
    const doses: Dose[] = []
    const asNeeded: { rx: Prescription; med: Medicine }[] = []
    const active: { rx: Prescription; med: Medicine; endsOn: Date }[] = []
    for (const rx of prescriptions.data ?? []) {
      for (const med of rx.medicines) {
        if (!isMedicineActive(rx, med, now)) continue
        active.push({ rx, med, endsOn: addDays(parseISO(rx.createdAt), (durationDays(med.duration) || 1) - 1) })
        const plan = dosePlan(med.frequency)
        if (plan.asNeeded) asNeeded.push({ rx, med })
        else if (!plan.weekly || weeklyDue(rx, now)) plan.slots.forEach((slot) => doses.push({ rx, med, slot }))
      }
    }
    return { doses, asNeeded, active }
  }, [prescriptions.data])

  const takenKey = (rxId: string, name: string, date: string, slot: DoseSlot) => `${rxId}|${name}|${date}|${slot}`
  const taken = useMemo(() => new Set((intakes.data ?? []).map((i) => takenKey(i.prescriptionId, i.medicine, i.date, i.slot))), [intakes.data])
  const takenToday = doses.filter((d) => taken.has(takenKey(d.rx.id, d.med.name, today, d.slot))).length

  // adherence for the last 7 days: taken doses / expected doses for each day
  const week = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const day = addDays(new Date(), i - 6)
      const ds = format(day, 'yyyy-MM-dd')
      let expected = 0
      let done = 0
      for (const rx of prescriptions.data ?? []) {
        for (const med of rx.medicines) {
          if (!isMedicineActive(rx, med, day)) continue
          const plan = dosePlan(med.frequency)
          if (plan.asNeeded || (plan.weekly && !weeklyDue(rx, day))) continue
          for (const slot of plan.slots) {
            expected++
            if (taken.has(takenKey(rx.id, med.name, ds, slot))) done++
          }
        }
      }
      return { label: format(day, 'EEE'), date: ds, expected, done }
    })
  }, [prescriptions.data, taken])

  const toggle = async (d: Dose) => {
    const key = takenKey(d.rx.id, d.med.name, today, d.slot)
    const wasTaken = taken.has(key)
    intakes.setData((list) =>
      wasTaken
        ? (list ?? []).filter((i) => takenKey(i.prescriptionId, i.medicine, i.date, i.slot) !== key)
        : [...(list ?? []), { id: key, patientId: '', prescriptionId: d.rx.id, medicine: d.med.name, date: today, slot: d.slot, takenAt: new Date().toISOString() }],
    )
    try {
      await medicineIntakeService.toggle({ prescriptionId: d.rx.id, medicine: d.med.name, date: today, slot: d.slot })
    } catch {
      void intakes.reload(true)
    }
  }

  // Browser reminders while this tab is open (push notifications come with the mobile app in future scope)
  useEffect(() => {
    if (!remindersOn) return
    const timers: number[] = []
    const now = new Date()
    for (const slot of ['morning', 'afternoon', 'night'] as DoseSlot[]) {
      const due = doses.filter((d) => d.slot === slot)
      if (!due.length) continue
      const at = new Date()
      at.setHours(SLOT_INFO[slot].hour, 0, 0, 0)
      const ms = at.getTime() - now.getTime()
      if (ms > 0) {
        timers.push(
          window.setTimeout(() => {
            const body = due.map((d) => `${d.med.name} ${d.med.dosage}`).join(', ')
            if ('Notification' in window && Notification.permission === 'granted') new Notification(`${SLOT_INFO[slot].label} medicines`, { body })
            toast(`${SLOT_INFO[slot].label} medicines: ${body}`, { icon: '💊', duration: 10000 })
          }, ms),
        )
      }
    }
    return () => timers.forEach((t) => clearTimeout(t))
  }, [remindersOn, doses])

  const enableReminders = async () => {
    if ('Notification' in window && Notification.permission === 'default') await Notification.requestPermission()
    setRemindersOn(true)
    toast.success('Reminders on. Keep this tab open to receive them.')
  }

  if (prescriptions.loading && !prescriptions.data) return <PageLoader />

  return (
    <div>
      <PageHeader
        title="Medicine schedule"
        description={`Today's doses from your active prescriptions, ${format(new Date(), 'EEEE d MMMM')}. Tick each dose when you take it.`}
        actions={
          <Button variant={remindersOn ? 'secondary' : 'outline'} icon={<BellRing className="h-4 w-4" />} onClick={enableReminders} disabled={remindersOn}>
            {remindersOn ? 'Reminders on' : 'Remind me'}
          </Button>
        }
      />

      {active.length === 0 ? (
        <Card>
          <EmptyState icon={<Pill className="h-6 w-6" />} title="No active medicines" description="When a doctor prescribes medicines, your daily schedule appears here." />
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
          <div className="space-y-4">
            {(['morning', 'afternoon', 'night'] as DoseSlot[]).map((slot) => {
              const list = doses.filter((d) => d.slot === slot)
              if (!list.length) return null
              const Icon = SLOT_ICONS[slot]
              return (
                <Card key={slot}>
                  <CardHeader title={SLOT_INFO[slot].label} description={`Around ${SLOT_INFO[slot].time}`} icon={<Icon className="h-5 w-5" />} />
                  <ul className="divide-y divide-line dark:divide-night-700">
                    {list.map((d) => {
                      const done = taken.has(takenKey(d.rx.id, d.med.name, today, d.slot))
                      return (
                        <li key={`${d.rx.id}-${d.med.name}`}>
                          <button type="button" onClick={() => void toggle(d)} className="flex w-full items-center gap-4 px-5 py-3.5 text-left hover:bg-slate-50 dark:hover:bg-night-700/50" aria-pressed={done}>
                            <span className={cn('flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border-2', done ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-slate-300 dark:border-night-500')}>
                              {done && <Check className="h-4 w-4" />}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className={cn('block font-semibold', done ? 'text-slate-400 line-through' : 'text-slate-900 dark:text-white')}>
                                {d.med.name} <span className="font-normal text-slate-500">{d.med.dosage}</span>
                              </span>
                              <span className="block text-xs text-slate-500">
                                {d.med.instructions || 'As directed'}, prescribed by {d.rx.doctor?.user?.name}
                              </span>
                            </span>
                            {dosePlan(d.med.frequency).weekly && <Badge tone="info">Weekly dose</Badge>}
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                </Card>
              )
            })}
            {asNeeded.length > 0 && (
              <Card className="p-5">
                <p className="font-semibold text-slate-900 dark:text-white">Only when needed</p>
                <ul className="mt-2 space-y-1 text-sm text-slate-600 dark:text-slate-300">
                  {asNeeded.map(({ rx, med }) => (
                    <li key={rx.id + med.name}>
                      {med.name} {med.dosage}: {med.instructions || 'take only if required'}
                    </li>
                  ))}
                </ul>
              </Card>
            )}
          </div>

          <div className="space-y-6">
            <Card className="p-5">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">Today</p>
              <p className="num mt-1 text-3xl font-bold text-slate-900 dark:text-white">
                {takenToday}
                <span className="text-lg font-medium text-slate-400">/{doses.length}</span>
              </p>
              <ProgressBar className="mt-3" value={doses.length ? (takenToday / doses.length) * 100 : 0} tone="success" label="Doses taken today" />
              <p className="mt-6 text-sm font-semibold text-slate-900 dark:text-white">Last 7 days</p>
              <div className="mt-3 flex items-end justify-between gap-2" role="img" aria-label="Doses taken in the last 7 days">
                {week.map((d) => {
                  const pct = d.expected ? d.done / d.expected : 0
                  return (
                    <div key={d.date} className="flex flex-1 flex-col items-center gap-1.5">
                      <div className="flex h-20 w-full items-end overflow-hidden rounded-md bg-brand-50 dark:bg-brand-500/10">
                        <div className={cn('w-full rounded-md', pct >= 0.99 ? 'bg-emerald-500' : pct > 0 ? 'bg-amber-400' : 'bg-transparent')} style={{ height: `${Math.max(pct * 100, d.expected ? 4 : 0)}%` }} title={`${d.done} of ${d.expected}`} />
                      </div>
                      <span className={cn('text-[11px]', d.date === today ? 'font-bold text-slate-900 dark:text-white' : 'text-slate-500')}>{d.label}</span>
                    </div>
                  )
                })}
              </div>
            </Card>
            <Card>
              <CardHeader title="Active courses" />
              <ul className="divide-y divide-line text-sm dark:divide-night-700">
                {active.map(({ rx, med, endsOn }) => (
                  <li key={rx.id + med.name} className="px-5 py-3">
                    <p className="font-semibold text-slate-900 dark:text-white">{med.name}</p>
                    <p className="text-xs text-slate-500">
                      {med.frequency}, until {formatDate(endsOn)}
                    </p>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        </div>
      )}
    </div>
  )
}
