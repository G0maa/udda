import { and, eq, isNull } from 'drizzle-orm'
import { contact } from '~~/server/db/schema'
import type { DrizzleExecutor } from '../../db/drizzle'
import type { ContactUuid } from './contact.schemas'

export type ContactRow = typeof contact.$inferSelect
export type ContactValues = Pick<typeof contact.$inferInsert, 'firstName' | 'lastName' | 'email' | 'phone' | 'address' | 'discount' | 'balance' | 'birthDate' | 'fileUuid' | 'avatarUuid'>

export const alive = (uuid: ContactUuid) => and(eq(contact.uuid, uuid), isNull(contact.deletedAt))

export async function insertContact(db: DrizzleExecutor, values: ContactValues): Promise<ContactUuid> {
  const [row] = await db.insert(contact).values(values).returning({ uuid: contact.uuid })
  return row!.uuid
}
