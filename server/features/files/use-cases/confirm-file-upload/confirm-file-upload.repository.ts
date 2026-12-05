import { sql } from 'drizzle-orm'
import { file } from '~~/db/drizzle/schema'
import type { DrizzleExecutor } from '../../../../db/drizzle'
import { alive } from '../../file.repository'

/** `file.updated_at` is `timestamptz`: `now()` needs no time-zone handling here (unlike the contact table). */
export async function confirmFileUpload(db: DrizzleExecutor, uuid: string, blurHash: string | null): Promise<boolean> {
  const rows = await db.update(file).set({ isUploadConfirmed: true, blurHash, updatedAt: sql`now()` }).where(alive(uuid)).returning({ uuid: file.uuid })
  return rows.length === 1
}
