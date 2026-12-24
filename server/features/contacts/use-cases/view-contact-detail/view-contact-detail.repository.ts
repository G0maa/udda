import { contact } from '~~/server/db/schema'
import type { DrizzleExecutor } from '../../../../db/drizzle'
import { alive, type ContactRow } from '../../contact.repository'
import type { ContactUuid } from '../../contact.schemas'

export async function findContact(db: DrizzleExecutor, uuid: ContactUuid): Promise<ContactRow | null> {
  const [row] = await db.select().from(contact).where(alive(uuid)).limit(1)
  return row ?? null
}
