import { and, eq, isNull } from 'drizzle-orm'
import { contact } from '~~/db/drizzle/schema'
import type { DrizzleExecutor } from '../../db/drizzle'
import { utcNow } from '../../db/utc-now'

export type ContactRow = typeof contact.$inferSelect
export type ContactValues = Pick<typeof contact.$inferInsert, 'firstName' | 'lastName' | 'email' | 'phone' | 'address' | 'discount' | 'balance' | 'birthDate' | 'fileUuid' | 'avatarUuid'>

export const alive = (uuid: string) => and(eq(contact.uuid, uuid), isNull(contact.deletedAt))

export async function insertContact(db: DrizzleExecutor, values: ContactValues): Promise<string> {
  const [row] = await db.insert(contact).values({ ...values, createdAt: utcNow, updatedAt: utcNow }).returning({ uuid: contact.uuid })
  return row!.uuid
}
