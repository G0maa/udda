import { type DrizzleDb, toSqlExecutor } from '../../../../db/drizzle'
import { events } from '../../../../events/bus'
import { exportFailed } from '../../export.events'
import type { ExportContactsData } from '../export-contacts/export-contacts.use-case'
import { failExport } from '../export-contacts/export-contacts.repository'

/** The failure branch: marks the export failed and emits the failed event, run once after the last attempt. */
export async function failContactExport(db: DrizzleDb, data: ExportContactsData, errorMessage: string): Promise<'failed' | 'already-finished'> {
  return db.transaction(async (tx) => {
    if (!(await failExport(tx, data.exportUuid, errorMessage))) {
      return 'already-finished'
    }
    await events.emit(exportFailed, { exportUuid: data.exportUuid, requestedByUserUuid: data.userUuid, errorMessage }, {
      tx: toSqlExecutor(tx),
      userUuid: data.userUuid,
      subjectId: data.exportUuid,
    })
    return 'failed'
  })
}
