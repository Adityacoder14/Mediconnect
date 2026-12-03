/**
 * Appointment slots: which times a doctor can be booked on a given day.
 * A slot is free when it is in the doctor's weekly schedule, not on leave,
 * not already booked, and not in the past.
 */
import { parseISO } from 'date-fns'
import { Appointment } from '../models/index.js'
import type { Doctor, SlotsResponse } from '../shared/types.js'
import { ApiError } from '../utils/ApiError.js'
import { fromMinutes, nowTime, toMinutes, todayStr } from '../utils/format.js'

/** All times in the doctor's weekly schedule for that date */
export function generateSlots(doctor: Doctor, date: string): string[] {
  const day = parseISO(date).getDay()
  const avail = doctor.availability.find((a) => a.day === day)
  if (!avail || !avail.enabled) return []
  const out: string[] = []
  for (const s of avail.sessions) {
    for (let t = toMinutes(s.start); t + doctor.slotMinutes <= toMinutes(s.end); t += doctor.slotMinutes) out.push(fromMinutes(t))
  }
  return out
}

export async function getSlots(doctor: Doctor, date: string, ignoreAppointmentId?: string): Promise<SlotsResponse> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new ApiError(400, 'Use a date like 2026-10-12.')
  const onLeave = doctor.leaves.includes(date)
  if (onLeave) return { date, onLeave, slots: [] }
  const booked = await Appointment.find({
    doctorId: doctor.id,
    date,
    status: { $ne: 'cancelled' },
    ...(ignoreAppointmentId ? { _id: { $ne: ignoreAppointmentId } } : {}),
  })
    .select('time')
    .lean()
  const taken = new Set(booked.map((a) => a.time))
  const today = todayStr()
  const now = toMinutes(nowTime())
  return {
    date,
    onLeave,
    slots: generateSlots(doctor, date).map((time) => ({
      time,
      available: !taken.has(time) && !(date === today && toMinutes(time) <= now) && date >= today,
    })),
  }
}

export async function assertSlotFree(doctor: Doctor, date: string, time: string, ignoreAppointmentId?: string): Promise<void> {
  if (date < todayStr()) throw new ApiError(400, 'You cannot book a date in the past.')
  const { slots, onLeave } = await getSlots(doctor, date, ignoreAppointmentId)
  if (onLeave) throw new ApiError(409, 'The doctor is on leave that day. Please choose another date.')
  const slot = slots.find((s) => s.time === time)
  if (!slot) throw new ApiError(400, 'The doctor is not available at that time.')
  if (!slot.available) throw new ApiError(409, 'That slot was just taken. Please pick another time.')
}

export const slotKeyOf = (doctorId: string, date: string, time: string) => `${doctorId}|${date}|${time}`
