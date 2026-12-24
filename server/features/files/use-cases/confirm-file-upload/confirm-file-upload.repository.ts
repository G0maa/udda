import { file } from '~~/server/db/schema'
import type { DrizzleExecutor } from '../../../../db/drizzle'
import { alive } from '../../file.repository'
import type { FileUuid } from '../../file.schemas'

export async function confirmFileUpload(db: DrizzleExecutor, uuid: FileUuid, blurHash: string | null): Promise<boolean> {
  const rows = await db.update(file).set({ isUploadConfirmed: true, blurHash }).where(alive(uuid)).returning({ uuid: file.uuid })
  return rows.length === 1
}
