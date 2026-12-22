import { enqueue } from '~~/layers/platform/server/utils/jobs'
import { type DrizzleDb, toSqlExecutor } from '../../../../db/drizzle'
import { exportContactsJob } from '../../export-contacts.job'
import { insertContactExport } from './request-contact-export.repository'
import type { UserUuid } from '../../../../../layers/platform/shared/user.uuid'
import type { ExportUuid } from '../../export.uuid'

/** The export row and the job commit together. */
export async function requestContactExport(db: DrizzleDb, userUuid: UserUuid): Promise<{ exportUuid: ExportUuid }> {
  return db.transaction(async (tx) => {
    const exportUuid = await insertContactExport(tx, userUuid)
    await enqueue(exportContactsJob, { exportUuid, userUuid }, { db: toSqlExecutor(tx) })
    return { exportUuid }
  })
}
