import type { z } from 'zod'
import type { ContactCreateSchema } from '~~/server/features/contacts/contact.schemas'
import { type DrizzleDb, type DrizzleTx, toSqlExecutor } from '../../../../db/drizzle'
import { events } from '../../../../events/app.bus'
import { FileNotFoundError } from '../../../files/file.errors'
import { confirmedFileExists } from '../../../files/file.repository'
import { contactCreated } from '../../contact.events'
import { requestToContactRow } from '../../contact.mappers'
import { insertContact } from '../../contact.repository'

/** Inside the caller's transaction (the inbox handler uses it with the inbox row). */
export async function createContactInTx(tx: DrizzleTx, input: z.output<typeof ContactCreateSchema>, actorUuid: string | null): Promise<{ uuid: string }> {
  for (const fileUuid of [input.fileUuid, input.avatarUuid]) {
    if (fileUuid !== null && !(await confirmedFileExists(tx, fileUuid))) {
      throw new FileNotFoundError(fileUuid)
    }
  }

  const uuid = await insertContact(tx, requestToContactRow(input))
  await events.emit(contactCreated, { contactUuid: uuid }, { tx: toSqlExecutor(tx), userUuid: actorUuid, subjectId: uuid })
  return { uuid }
}

export async function createContact(db: DrizzleDb, input: z.output<typeof ContactCreateSchema>, actorUuid: string | null): Promise<{ uuid: string }> {
  return db.transaction(tx => createContactInTx(tx, input, actorUuid))
}
