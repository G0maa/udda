import { and, eq } from 'drizzle-orm'
import { exportTable } from '~~/db/drizzle/schema'
import type { DrizzleExecutor } from '../../../../db/drizzle'
import { utcNow } from '../../../../db/utc-now'

export async function failExport(db: DrizzleExecutor, uuid: string, errorMessage: string): Promise<boolean> {
  const rows = await db.update(exportTable)
    .set({ status: 'failed', errorMessage, updatedAt: utcNow })
    .where(and(eq(exportTable.uuid, uuid), eq(exportTable.status, 'created')))
    .returning({ uuid: exportTable.uuid })
  return rows.length === 1
}
