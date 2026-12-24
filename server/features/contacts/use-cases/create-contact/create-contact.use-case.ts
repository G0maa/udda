import type { z } from 'zod'
import type { ContactInputSchema } from '~~/server/features/contacts/contact.schemas'
import { type DrizzleDb, toSqlExecutor } from '../../../../db/drizzle'
import { events } from '../../../../events/app.bus'
import { FileNotFoundError } from '../../../files/file.errors'
import { confirmedFileExists } from '../../../files/file.repository'
import { contactCreated } from '../../contact.events'
import { requestToContactRow } from '../../contact.mappers'
import { insertContact } from '../../contact.repository'
import type { UserUuid } from '@udda/platform/shared/user.uuid'
import type { ContactUuid } from '../../contact.schemas'

export async function createContact(db: DrizzleDb, input: z.output<typeof ContactInputSchema>, actorUuid: UserUuid | null): Promise<{ uuid: ContactUuid }> {
  return db.transaction(async (tx) => {
    for (const fileUuid of [input.fileUuid, input.avatarUuid]) {
      if (fileUuid !== null && !(await confirmedFileExists(tx, fileUuid))) {
        throw new FileNotFoundError(fileUuid)
      }
    }

    const uuid = await insertContact(tx, requestToContactRow(input))
    await events.emit(contactCreated, { contactUuid: uuid }, { tx: toSqlExecutor(tx), userUuid: actorUuid, subjectId: uuid })
    return { uuid }
  })
}
