import { setTimeout as sleep } from 'node:timers/promises'
import type { FileStorage } from '~~/layers/platform/server/lib/files/storage'
import { type DrizzleDb, toSqlExecutor } from '../../../../db/drizzle'
import { events } from '../../../../events/app.bus'
import { toCsv } from './csv'
import { exportSucceeded } from '../../export.events'
import type { ExportUuid } from '../../export.schemas'
import type { ExportContactsData } from '../../export-contacts.job'
import { completeExport, findExportStatus, findLiveContacts, insertExportFile, lockCreatedExport } from './export-contacts.repository'
import { FileUuid } from '../../../files/file.schemas'

/** CSV columns (English keys). */
export const CONTACT_CSV_COLUMNS = ['uuid', 'firstName', 'lastName', 'email', 'phone']

export const exportFileKey = (exportUuid: ExportUuid): string => `exports/${exportUuid}.csv`

export interface ExportContactsDeps {
  db: DrizzleDb
  storage: FileStorage
  /** Test hook: time to kill the worker after the upload, before the commit. */
  delayBeforeCommitMs: number
}

/**
 * Worker slice of the export, idempotent: the object key
 * and the file row derive from the export, and the commit only happens while the export is still `created`.
 * A retry after a crash overwrites the same object. Failures throw (pg-boss retries); the dead-letter job
 * marks the export failed after the last attempt.
 */
export async function exportContacts(deps: ExportContactsDeps, data: ExportContactsData): Promise<'done' | 'already-finished'> {
  const status = await findExportStatus(deps.db, data.exportUuid)
  if (status === null) {
    throw new Error(`Export ${data.exportUuid} not found`)
  }
  if (status !== 'created') {
    return 'already-finished'
  }

  const key = exportFileKey(data.exportUuid)
  await deps.storage.upload(key, toCsv(await findLiveContacts(deps.db), CONTACT_CSV_COLUMNS), 'text/csv')

  if (deps.delayBeforeCommitMs > 0) {
    await sleep(deps.delayBeforeCommitMs)
  }

  return deps.db.transaction(async (tx) => {
    if (!(await lockCreatedExport(tx, data.exportUuid))) {
      return 'already-finished'
    }
    // The file row reuses the export's uuid: one file per export, whatever the number of attempts.
    const fileUuid = FileUuid.parse(data.exportUuid)
    await insertExportFile(tx, { uuid: fileUuid, key, uploaderUuid: data.userUuid })
    await completeExport(tx, data.exportUuid, fileUuid)
    await events.emit(exportSucceeded, { exportUuid: data.exportUuid, fileUuid, requestedByUserUuid: data.userUuid }, {
      tx: toSqlExecutor(tx),
      userUuid: data.userUuid,
      subjectId: data.exportUuid,
    })
    return 'done'
  })
}
