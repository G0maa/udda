import { type DrizzleDb, toSqlExecutor } from '../../../../db/drizzle'
import { events } from '../../../../events/app.bus'
import { ContactNotFoundError } from '../../contact.errors'
import { contactDeleted } from '../../contact.events'
import { softDeleteContact } from './delete-contact.repository'

export async function deleteContact(db: DrizzleDb, uuid: string, actorUuid: string): Promise<void> {
  await db.transaction(async (tx) => {
    if (!(await softDeleteContact(tx, uuid))) {
      throw new ContactNotFoundError(uuid)
    }
    await events.emit(contactDeleted, { contactUuid: uuid }, { tx: toSqlExecutor(tx), userUuid: actorUuid, subjectId: uuid })
  })
}
