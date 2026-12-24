import type { z } from 'zod'
import type { ContactUpdateSchema } from './update-contact.contract'
import { type DrizzleDb, toSqlExecutor } from '../../../../db/drizzle'
import { events } from '../../../../events/app.bus'
import { FileNotFoundError } from '../../../files/file.errors'
import { confirmedFileExists } from '../../../files/file.repository'
import { ContactNotFoundError } from '../../contact.errors'
import { contactUpdated } from '../../contact.events'
import { toDiscountAmount } from '../../contact.repository'
import { updateContactRow } from './update-contact.repository'
import type { UserUuid } from '@udda/platform/shared/user.uuid'

export async function updateContact(db: DrizzleDb, input: z.output<typeof ContactUpdateSchema>, actorUuid: UserUuid): Promise<void> {
  const { uuid, ...values } = input
  for (const fileUuid of [input.fileUuid, input.avatarUuid]) {
    if (fileUuid !== null && !(await confirmedFileExists(db, fileUuid))) {
      throw new FileNotFoundError(fileUuid)
    }
  }
  await db.transaction(async (tx) => {
    if (!(await updateContactRow(tx, uuid, { ...values, discount: toDiscountAmount(input.discount) }))) {
      throw new ContactNotFoundError(uuid)
    }
    await events.emit(contactUpdated, { contactUuid: uuid }, { tx: toSqlExecutor(tx), userUuid: actorUuid, subjectId: uuid })
  })
}
