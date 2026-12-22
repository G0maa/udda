import { and, eq } from 'drizzle-orm'
import type { ExportDto } from '~~/server/features/exports/export.schemas'
import { exportTable, file } from '~~/server/db/schema'
import type { DrizzleExecutor } from '../../../../db/drizzle'
import { ExportNotFoundError } from '../../export.errors'
import type { UserUuid } from '../../../../../layers/platform/shared/user.uuid'
import type { ExportUuid } from '../../export.uuid'

export const EXPORT_DOWNLOAD_EXPIRES_IN_SECONDS = 300

/** Own exports only: another user's export answers 404, as an unknown one. */
export async function viewExport(db: DrizzleExecutor, query: { uuid: ExportUuid, userUuid: UserUuid }): Promise<ExportDto> {
  const [row] = await db.select({
    uuid: exportTable.uuid,
    status: exportTable.status,
    type: exportTable.type,
    createdAt: exportTable.createdAt,
    errorMessage: exportTable.errorMessage,
    fileName: file.name,
    fileKey: file.key,
  })
    .from(exportTable)
    .leftJoin(file, eq(file.uuid, exportTable.fileUuid))
    .where(and(eq(exportTable.uuid, query.uuid), eq(exportTable.requestedByUserUuid, query.userUuid)))
    .limit(1)

  if (row === undefined) {
    throw new ExportNotFoundError(query.uuid)
  }

  const downloadUrl = row.status === 'succeeded' && row.fileKey !== null
    ? await useFileStorage().createDownloadUrl(row.fileKey, { fileName: row.fileName ?? 'contacts.csv', expiresInSeconds: EXPORT_DOWNLOAD_EXPIRES_IN_SECONDS })
    : null

  return { uuid: row.uuid, status: row.status, type: row.type, createdAt: row.createdAt, fileName: row.fileName, downloadUrl, errorMessage: row.errorMessage }
}
