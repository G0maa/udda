import { and, eq, inArray, isNull } from 'drizzle-orm'
import { file } from '~~/server/db/schema'
import type { DrizzleExecutor } from '../../db/drizzle'
import type { FileUuid } from './file.schemas'

export type FileRow = typeof file.$inferSelect

export const alive = (uuid: FileUuid) => and(eq(file.uuid, uuid), isNull(file.deletedAt))

export async function findFile(db: DrizzleExecutor, uuid: FileUuid): Promise<FileRow | null> {
  const [row] = await db.select().from(file).where(alive(uuid)).limit(1)
  return row ?? null
}

export async function findFiles(db: DrizzleExecutor, uuids: FileUuid[]): Promise<FileRow[]> {
  if (uuids.length === 0) {
    return []
  }
  return db.select().from(file).where(and(inArray(file.uuid, uuids), isNull(file.deletedAt)))
}

/** A contact may only point at an uploaded (confirmed) file. */
export async function confirmedFileExists(db: DrizzleExecutor, uuid: FileUuid): Promise<boolean> {
  const [row] = await db.select({ uuid: file.uuid }).from(file).where(and(alive(uuid), eq(file.isUploadConfirmed, true))).limit(1)
  return row !== undefined
}
