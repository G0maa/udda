import { exportTable } from '~~/db/drizzle/schema'
import type { DrizzleExecutor } from '../../../../db/drizzle'
import { utcNow } from '../../../../db/utc-now'

export async function insertContactExport(db: DrizzleExecutor, requestedByUserUuid: string): Promise<string> {
  const [row] = await db.insert(exportTable)
    .values({ type: 'contact_csv', requestedByUserUuid, createdAt: utcNow, updatedAt: utcNow })
    .returning({ uuid: exportTable.uuid })
  return row!.uuid
}
