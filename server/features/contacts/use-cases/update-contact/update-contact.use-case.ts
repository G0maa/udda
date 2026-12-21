import type { z } from 'zod'
import type { ContactUpdateSchema } from '~~/server/features/contacts/contact.schemas'
import { type DrizzleDb, toSqlExecutor } from '../../../../db/drizzle'
import { events } from '../../../../events/app.bus'
import { FileNotFoundError } from '../../../files/file.errors'
import { confirmedFileExists } from '../../../files/file.repository'
import { ContactNotFoundError } from '../../contact.errors'
import { contactUpdated } from '../../contact.events'
import { requestToContactRow } from '../../contact.mappers'
import { updateContactRow } from './update-contact.repository'

export async function updateContact(db: DrizzleDb, uuid: string, input: z.output<typeof ContactUpdateSchema>, actorUuid: string): Promise<void> {
  for (const fileUuid of [input.fileUuid, input.avatarUuid]) {
    if (fileUuid !== null && !(await confirmedFileExists(db, fileUuid))) {
      throw new FileNotFoundError(fileUuid)
    }
  }
  await db.transaction(async (tx) => {
    if (!(await updateContactRow(tx, uuid, { ...requestToContactRow(input), isActive: input.isActive }))) {
      throw new ContactNotFoundError(uuid)
    }
    await events.emit(contactUpdated, { contactUuid: uuid }, { tx: toSqlExecutor(tx), userUuid: actorUuid, subjectId: uuid })
  })
}
