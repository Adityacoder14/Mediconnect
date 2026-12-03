/**
 * Shared Mongoose helpers.
 *
 * - Every document uses a readable string _id such as "a_m3k9x2ab1c".
 * - The API returns `id` instead of `_id` (the frontend types use `id`).
 * - Dates are stored as ISO strings ("2026-10-12T09:30:00.000Z") or calendar days ("2026-10-12"),
 *   exactly the format the React app sends and displays. ISO strings sort correctly as text,
 *   so date range queries ($gte / $lte) work on them.
 */
import { Schema, type SchemaDefinition } from 'mongoose'
import { uid } from '../utils/id.js'

export type WithMongoId<T> = Omit<T, 'id'> & { _id: string }

export function makeSchema<T>(prefix: string, definition: SchemaDefinition, options: { timestamps?: boolean } = {}) {
  return new Schema<WithMongoId<T>>(
    {
      _id: { type: String, default: () => uid(prefix) },
      ...definition,
    } as SchemaDefinition,
    {
      versionKey: false,
      timestamps: options.timestamps ?? false,
      toJSON: { transform: (_doc, ret: Record<string, unknown>) => renameId(ret) },
      toObject: { transform: (_doc, ret: Record<string, unknown>) => renameId(ret) },
    },
  )
}

function renameId(ret: Record<string, unknown>) {
  if (ret._id !== undefined) {
    ret.id = ret._id
    delete ret._id
  }
  return ret
}

/** Converts a lean document (or a hydrated one) into the API shape: _id -> id */
export function out<T>(doc: unknown): T {
  if (!doc) return doc as T
  const d = doc as { toObject?: () => unknown; _id?: unknown }
  if (typeof d.toObject === 'function') return d.toObject() as T
  const { _id, ...rest } = doc as Record<string, unknown>
  return { id: _id, ...rest } as T
}

export function outAll<T>(docs: unknown[]): T[] {
  return docs.map((d) => out<T>(d))
}

/** Sub-document schemas don't need their own _id */
export const sub = { _id: false } as const
