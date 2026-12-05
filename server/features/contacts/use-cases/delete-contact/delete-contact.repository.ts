import { contact } from '~~/db/drizzle/schema'
import type { DrizzleExecutor } from '../../../../db/drizzle'
import { utcNow } from '../../../../db/utc-now'
import { alive } from '../../contact.repository'

export async function softDeleteContact(db: DrizzleExecutor, uuid: string): Promise<boolean> {
  const rows = await db.update(contact).set({ deletedAt: utcNow, updatedAt: utcNow }).where(alive(uuid)).returning({ uuid: contact.uuid })
  return rows.length === 1
}
