import { and, eq } from 'drizzle-orm'
import { exportTable } from '~~/server/db/schema'
import type { DrizzleExecutor } from '../../../../db/drizzle'
import type { ExportUuid } from '../../export.schemas'

export async function failExport(db: DrizzleExecutor, uuid: ExportUuid, errorMessage: string): Promise<boolean> {
  const rows = await db.update(exportTable)
    .set({ status: 'failed', errorMessage })
    .where(and(eq(exportTable.uuid, uuid), eq(exportTable.status, 'created')))
    .returning({ uuid: exportTable.uuid })
  return rows.length === 1
}
