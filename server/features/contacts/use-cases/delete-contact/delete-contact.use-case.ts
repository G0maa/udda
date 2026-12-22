import { type DrizzleDb, toSqlExecutor } from '../../../../db/drizzle'
import { events } from '../../../../events/app.bus'
import { ContactNotFoundError } from '../../contact.errors'
import { contactDeleted } from '../../contact.events'
import { softDeleteContact } from './delete-contact.repository'
import type { UserUuid } from '../../../../../layers/platform/shared/user.uuid'
import type { ContactUuid } from '../../contact.uuid'

export async function deleteContact(db: DrizzleDb, uuid: ContactUuid, actorUuid: UserUuid): Promise<void> {
  await db.transaction(async (tx) => {
    if (!(await softDeleteContact(tx, uuid))) {
      throw new ContactNotFoundError(uuid)
    }
    await events.emit(contactDeleted, { contactUuid: uuid }, { tx: toSqlExecutor(tx), userUuid: actorUuid, subjectId: uuid })
  })
}
