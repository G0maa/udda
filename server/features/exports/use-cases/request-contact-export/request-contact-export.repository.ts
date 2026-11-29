import { sql } from 'drizzle-orm'
import { exportTable } from '~~/db/drizzle/schema'
import type { DrizzleExecutor } from '../../../../db/drizzle'

/** `export.created_at` / `updated_at` are UTC `timestamp`s (see contact.repository.ts). */
const utcNow = sql`(now() at time zone 'utc')`

export async function insertContactExport(db: DrizzleExecutor, requestedByUserUuid: string): Promise<string> {
  const [row] = await db.insert(exportTable)
    .values({ type: 'contact_csv', requestedByUserUuid, createdAt: utcNow, updatedAt: utcNow })
    .returning({ uuid: exportTable.uuid })
  return row!.uuid
}
