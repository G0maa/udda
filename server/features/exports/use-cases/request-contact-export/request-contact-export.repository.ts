import { exportTable } from '~~/server/db/schema'
import type { DrizzleExecutor } from '../../../../db/drizzle'
import type { UserUuid } from '../../../../../layers/platform/shared/user.uuid'
import type { ExportUuid } from '../../export.uuid'

export async function insertContactExport(db: DrizzleExecutor, requestedByUserUuid: UserUuid): Promise<ExportUuid> {
  const [row] = await db.insert(exportTable)
    .values({ type: 'contact_csv', requestedByUserUuid })
    .returning({ uuid: exportTable.uuid })
  return row!.uuid
}
