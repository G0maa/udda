import type { DrizzleDb } from '../../../../db/drizzle'
import { events } from '../../../../events/app.bus'
import { exportFailed } from '../../export.events'
import type { ExportContactsData } from '../../export-contacts.job'
import { failExport } from './fail-contact-export.repository'

/** The failure branch: marks the export failed and emits the failed event, run once after the last attempt. */
export async function failContactExport(db: DrizzleDb, data: ExportContactsData, errorMessage: string): Promise<'failed' | 'already-finished'> {
  return db.transaction(async (tx) => {
    if (!(await failExport(tx, data.exportUuid, errorMessage))) {
      return 'already-finished'
    }
    await events.emit(tx, exportFailed, { exportUuid: data.exportUuid, requestedByUserUuid: data.userUuid, errorMessage }, data.userUuid)
    return 'failed'
  })
}
