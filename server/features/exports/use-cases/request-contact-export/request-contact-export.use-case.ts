import { enqueue } from '~~/layers/platform/server/utils/jobs'
import { type DrizzleDb, toSqlExecutor } from '../../../../db/drizzle'
import { exportContactsJob } from '../export-contacts/export-contacts.job'
import { insertContactExport } from './request-contact-export.repository'

/** The export row and the job commit together. */
export async function requestContactExport(db: DrizzleDb, userUuid: string): Promise<{ exportUuid: string }> {
  return db.transaction(async (tx) => {
    const exportUuid = await insertContactExport(tx, userUuid)
    await enqueue(exportContactsJob, { exportUuid, userUuid }, { db: toSqlExecutor(tx) })
    return { exportUuid }
  })
}
