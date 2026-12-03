/**
 * Side effects that many controllers need:
 *   notify()      saves a notification and pushes it live to the user (Socket.IO)
 *   notifyRole()  the same for every active user with a role (e.g. all lab staff)
 *   audit()       writes an entry in the admin's activity log
 *   nextCode()    human-friendly running numbers (APT-1001, RX-5001 ...)
 */
import type { Request } from 'express'
import { AuditLog, Counter, Notification, User } from '../models/index.js'
import type { AppNotification, NotificationType, Role } from '../shared/types.js'
import { emitToUser } from '../socket/index.js'

export async function notify(userId: string | undefined, type: NotificationType, title: string, message: string, link?: string): Promise<void> {
  if (!userId) return
  const doc = await Notification.create({ userId, type, title, message, link, read: false })
  emitToUser(userId, 'notification:new', doc.toJSON() as unknown as AppNotification)
}

export async function notifyRole(role: Role, type: NotificationType, title: string, message: string, link?: string): Promise<void> {
  const users = await User.find({ role, isActive: true }).select('_id').lean()
  await Promise.all(users.map((u) => notify(u._id, type, title, message, link)))
}

const MAX_AUDIT_LOGS = 5000

export async function audit(req: Request | null, action: string, entity: string, details: string, entityId?: string): Promise<void> {
  const u = req?.user
  await AuditLog.create({
    userId: u?.id ?? 'system',
    userName: u?.name ?? 'System',
    role: u?.role ?? 'system',
    action,
    entity,
    entityId,
    details,
  })
  // Keep the collection small on the free Atlas tier: trim the oldest entries now and then
  if (Math.random() < 0.02) {
    const count = await AuditLog.countDocuments()
    if (count > MAX_AUDIT_LOGS) {
      const oldest = await AuditLog.find().sort({ createdAt: 1 }).limit(count - MAX_AUDIT_LOGS).select('_id').lean()
      await AuditLog.deleteMany({ _id: { $in: oldest.map((o) => o._id) } })
    }
  }
}

export type CodeKey = 'APT' | 'RX' | 'LAB' | 'INV' | 'PAT'

function formatCode(key: CodeKey, n: number): string {
  if (key === 'INV') return `INV-${new Date().getFullYear()}-${n}`
  if (key === 'PAT') return `MC-P-${String(n).padStart(4, '0')}`
  return `${key}-${n}`
}

export async function nextCode(key: CodeKey): Promise<string> {
  return (await nextCodes(key, 1))[0]
}

/** Reserves `count` numbers in ONE atomic update (e.g. three lab orders -> LAB-3201, LAB-3202, LAB-3203) */
export async function nextCodes(key: CodeKey, count: number): Promise<string[]> {
  if (count <= 0) return []
  const counter = await Counter.findOneAndUpdate({ _id: key }, { $inc: { seq: count } }, { upsert: true, returnDocument: 'after' }).lean()
  const last = counter!.seq
  return Array.from({ length: count }, (_, i) => formatCode(key, last - count + 1 + i))
}
