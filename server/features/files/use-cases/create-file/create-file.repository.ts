import { file } from '~~/db/drizzle/schema'
import type { DrizzleExecutor } from '../../../../db/drizzle'

export async function insertFile(db: DrizzleExecutor, values: Pick<typeof file.$inferInsert, 'uuid' | 'name' | 'mimeType' | 'key' | 'uploaderUuid'>): Promise<void> {
  await db.insert(file).values(values)
}
