import { sql } from 'drizzle-orm'
import { contact } from '~~/server/db/schema'
import type { DrizzleExecutor } from '../../../../db/drizzle'
import { alive } from '../../contact.repository'
import type { ContactUuid } from '../../contact.schemas'

export async function softDeleteContact(db: DrizzleExecutor, uuid: ContactUuid): Promise<boolean> {
  const rows = await db.update(contact).set({ deletedAt: sql`now()` }).where(alive(uuid)).returning({ uuid: contact.uuid })
  return rows.length === 1
}
