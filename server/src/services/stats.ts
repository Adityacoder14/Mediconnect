/**
 * Small aggregation helpers shared by the dashboards.
 * Each pipeline computes ONE number, which keeps them simple to read and explain.
 */
import { Appointment, Invoice } from '../models/index.js'

/** Sum of a numeric field over the documents that match (e.g. total of unpaid bills) */
async function sumOf(model: typeof Invoice | typeof Appointment, match: Record<string, unknown>, field: string): Promise<number> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [r] = await (model as any).aggregate([{ $match: match }, { $group: { _id: null, total: { $sum: `$${field}` } } }])
  return (r?.total as number | undefined) ?? 0
}

export const sumInvoices = (match: Record<string, unknown>) => sumOf(Invoice, match, 'total')

/** Average star rating (1 decimal) and how many ratings it is based on */
export async function averageRating(match: Record<string, unknown> = {}): Promise<{ avg: number; count: number }> {
  const filter = { ...match, 'rating.stars': { $gte: 1 } }
  const [stars, count] = await Promise.all([sumOf(Appointment, filter, 'rating.stars'), Appointment.countDocuments(filter)])
  return { avg: count ? Math.round((stars / count) * 10) / 10 : 0, count }
}
