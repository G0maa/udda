import { and, eq, isNull } from 'drizzle-orm'
import { contact } from '~~/server/db/schema'
import type { MonetaryDto } from '#shared/schemas/monetary.schema'
import { toPrecision } from '#shared/value-objects/money'
import type { DrizzleExecutor } from '../../db/drizzle'
import type { ContactUuid } from './contact.schemas'

/** The discount column holds an EUR amount at precision 4. */
export const DISCOUNT_PRECISION = 4

export function toDiscountAmount(discount: MonetaryDto | null): number | null {
  return discount === null ? null : toPrecision(discount, DISCOUNT_PRECISION).amount
}

export const alive = (uuid: ContactUuid) => and(eq(contact.uuid, uuid), isNull(contact.deletedAt))

export async function insertContact(db: DrizzleExecutor, values: typeof contact.$inferInsert): Promise<ContactUuid> {
  const [row] = await db.insert(contact).values(values).returning({ uuid: contact.uuid })
  return row!.uuid
}
