import { contact } from '~~/db/drizzle/schema'
import type { DrizzleExecutor } from '../../../../db/drizzle'
import { alive, type ContactRow } from '../../contact.repository'

export async function findContact(db: DrizzleExecutor, uuid: string): Promise<ContactRow | null> {
  const [row] = await db.select().from(contact).where(alive(uuid)).limit(1)
  return row ?? null
}
