import { contact } from '~~/db/drizzle/schema'
import type { DrizzleExecutor } from '../../../../db/drizzle'
import { utcNow } from '../../../../db/utc-now'
import { alive, type ContactValues } from '../../contact.repository'

export async function updateContactRow(db: DrizzleExecutor, uuid: string, values: ContactValues & { isActive: boolean }): Promise<boolean> {
  const rows = await db.update(contact).set({ ...values, updatedAt: utcNow }).where(alive(uuid)).returning({ uuid: contact.uuid })
  return rows.length === 1
}
