import { exportTable } from '~~/server/db/schema'
import type { DrizzleExecutor } from '../../../../db/drizzle'
import type { UserUuid } from '@udda/platform/shared/user.uuid'
import type { ExportUuid } from '../../export.schemas'

export async function insertContactExport(db: DrizzleExecutor, requestedByUserUuid: UserUuid): Promise<ExportUuid> {
  const [row] = await db.insert(exportTable)
    .values({ type: 'contact_csv', requestedByUserUuid })
    .returning({ uuid: exportTable.uuid })
  return row!.uuid
}
