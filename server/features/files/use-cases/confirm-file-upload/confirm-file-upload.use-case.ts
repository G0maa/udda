import { type DrizzleDb, toSqlExecutor } from '../../../../db/drizzle'
import { events } from '../../../../events/app.bus'
import { FileNotFoundError } from '../../file.errors'
import { fileUploaded } from '../../file.events'
import { findFile } from '../../file.repository'
import { confirmFileUpload } from './confirm-file-upload.repository'
import type { UserUuid } from '../../../../../layers/platform/shared/user.uuid'
import type { FileUuid } from '../../file.uuid'

export async function confirmUpload(db: DrizzleDb, uuid: FileUuid, blurHash: string | null, actorUuid: UserUuid): Promise<void> {
  await db.transaction(async (tx) => {
    const row = await findFile(tx, uuid)
    if (row === null || !(await confirmFileUpload(tx, uuid, blurHash))) {
      throw new FileNotFoundError(uuid)
    }
    await events.emit(fileUploaded, { fileUuid: uuid, fileName: row.name, blurHash }, { tx: toSqlExecutor(tx), userUuid: actorUuid, subjectId: uuid })
  })
}
