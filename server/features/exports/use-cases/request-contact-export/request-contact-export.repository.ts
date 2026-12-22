import { exportTable } from '~~/server/db/schema'
import type { DrizzleExecutor } from '../../../../db/drizzle'

export async function insertContactExport(db: DrizzleExecutor, requestedByUserUuid: string): Promise<string> {
  const [row] = await db.insert(exportTable)
    .values({ type: 'contact_csv', requestedByUserUuid })
    .returning({ uuid: exportTable.uuid })
  return row!.uuid
}
