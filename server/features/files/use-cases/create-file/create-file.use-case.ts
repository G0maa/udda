import { randomUUID } from 'node:crypto'
import { fileStorageKey } from '~~/layers/platform/server/lib/files/keys'
import type { MimeTypeValue } from '~~/layers/platform/server/lib/files/mime-type'
import { type DrizzleDb, toSqlExecutor } from '../../../../db/drizzle'
import { events } from '../../../../events/app.bus'
import { fileCreated } from '../../file.events'
import { insertFile } from './create-file.repository'
import type { UserUuid } from '../../../../../layers/platform/shared/user.uuid'
import { FileUuid } from '../../file.uuid'

/** Lifetime of the upload URL: 10 minutes. */
export const UPLOAD_URL_EXPIRES_IN_SECONDS = 10 * 60

export async function createFile(db: DrizzleDb, input: { name: string, mimeType: MimeTypeValue }, uploaderUuid: UserUuid) {
  const uuid = FileUuid.parse(randomUUID())
  const key = fileStorageKey({ env: useRuntimeConfig().environment, fileUuid: uuid, mimeType: input.mimeType })
  // Signing is local (no S3 call), so the URL is made before the transaction.
  const uploadUrl = await useFileStorage().createUploadUrl(key, { contentType: input.mimeType, expiresInSeconds: UPLOAD_URL_EXPIRES_IN_SECONDS })

  await db.transaction(async (tx) => {
    await insertFile(tx, { uuid, name: input.name, mimeType: input.mimeType, key, uploaderUuid })
    await events.emit(fileCreated, { fileUuid: uuid, fileName: input.name }, { tx: toSqlExecutor(tx), userUuid: uploaderUuid, subjectId: uuid })
  })

  return { uuid, name: input.name, mimeType: input.mimeType, uploadUrl }
}
