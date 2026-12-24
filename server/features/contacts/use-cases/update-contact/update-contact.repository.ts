import { contact } from '~~/server/db/schema'
import type { DrizzleExecutor } from '../../../../db/drizzle'
import { alive, type ContactValues } from '../../contact.repository'
import type { ContactUuid } from '../../contact.schemas'

export async function updateContactRow(db: DrizzleExecutor, uuid: ContactUuid, values: ContactValues & { isActive: boolean }): Promise<boolean> {
  const rows = await db.update(contact).set(values).where(alive(uuid)).returning({ uuid: contact.uuid })
  return rows.length === 1
}
