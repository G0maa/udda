import { and, eq, inArray, isNull, sql } from 'drizzle-orm'
import { file } from '~~/db/drizzle/schema'
import type { DrizzleExecutor } from '../../db/drizzle'

export type FileRow = typeof file.$inferSelect

const alive = (uuid: string) => and(eq(file.uuid, uuid), isNull(file.deletedAt))

export async function insertFile(db: DrizzleExecutor, values: Pick<typeof file.$inferInsert, 'uuid' | 'name' | 'mimeType' | 'key' | 'uploaderUuid'>): Promise<void> {
  await db.insert(file).values(values)
}

export async function findFile(db: DrizzleExecutor, uuid: string): Promise<FileRow | null> {
  const [row] = await db.select().from(file).where(alive(uuid)).limit(1)
  return row ?? null
}

export async function findFiles(db: DrizzleExecutor, uuids: string[]): Promise<FileRow[]> {
  if (uuids.length === 0) {
    return []
  }
  return db.select().from(file).where(and(inArray(file.uuid, uuids), isNull(file.deletedAt)))
}

/** `file.updated_at` is `timestamptz`: `now()` needs no time-zone handling here (unlike the contact table). */
export async function confirmFileUpload(db: DrizzleExecutor, uuid: string, blurHash: string | null): Promise<boolean> {
  const rows = await db.update(file).set({ isUploadConfirmed: true, blurHash, updatedAt: sql`now()` }).where(alive(uuid)).returning({ uuid: file.uuid })
  return rows.length === 1
}

/** A contact may only point at an uploaded (confirmed) file. */
export async function confirmedFileExists(db: DrizzleExecutor, uuid: string): Promise<boolean> {
  const [row] = await db.select({ uuid: file.uuid }).from(file).where(and(alive(uuid), eq(file.isUploadConfirmed, true))).limit(1)
  return row !== undefined
}
