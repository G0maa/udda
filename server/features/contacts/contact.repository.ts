import { and, eq, isNull, sql } from 'drizzle-orm'
import { contact } from '~~/db/drizzle/schema'
import type { DrizzleExecutor } from '../../db/drizzle'

export type ContactRow = typeof contact.$inferSelect
export type ContactValues = Pick<typeof contact.$inferInsert, 'firstName' | 'lastName' | 'email' | 'phone' | 'address' | 'discount' | 'balance' | 'birthDate' | 'fileUuid' | 'avatarUuid'>

/**
 * The contact columns are `timestamp(3) without time zone` holding UTC. `now()` would be cast with the session's
 * TimeZone (the pool does not set one), so writes use the UTC wall time explicitly.
 */
const utcNow = sql`(now() at time zone 'utc')`

const alive = (uuid: string) => and(eq(contact.uuid, uuid), isNull(contact.deletedAt))

export async function insertContact(db: DrizzleExecutor, values: ContactValues): Promise<string> {
  const [row] = await db.insert(contact).values({ ...values, createdAt: utcNow, updatedAt: utcNow }).returning({ uuid: contact.uuid })
  return row!.uuid
}

export async function findContact(db: DrizzleExecutor, uuid: string): Promise<ContactRow | null> {
  const [row] = await db.select().from(contact).where(alive(uuid)).limit(1)
  return row ?? null
}

export async function updateContactRow(db: DrizzleExecutor, uuid: string, values: ContactValues & { isActive: boolean }): Promise<boolean> {
  const rows = await db.update(contact).set({ ...values, updatedAt: utcNow }).where(alive(uuid)).returning({ uuid: contact.uuid })
  return rows.length === 1
}

export async function softDeleteContact(db: DrizzleExecutor, uuid: string): Promise<boolean> {
  const rows = await db.update(contact).set({ deletedAt: utcNow, updatedAt: utcNow }).where(alive(uuid)).returning({ uuid: contact.uuid })
  return rows.length === 1
}
