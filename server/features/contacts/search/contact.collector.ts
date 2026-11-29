import { and, asc, gt, gte, isNotNull, isNull, type SQL, sql } from 'drizzle-orm'
import { contact } from '~~/db/drizzle/schema'
import type { Collector } from '~~/layers/platform/server/lib/search/collection'
import type { DrizzleExecutor } from '../../../db/drizzle'
import type { ContactRow } from '../contact.repository'
import type { TypesenseContact } from './contact.collection'

const BATCH_SIZE = 1_000

/** Missing values are left out (Typesense optional fields). */
export function toTypesenseContact(row: Pick<ContactRow, 'uuid' | 'firstName' | 'lastName' | 'email' | 'phone' | 'isActive' | 'address'>): TypesenseContact {
  const address = row.address
  const document: TypesenseContact = {
    id: row.uuid,
    name: `${row.firstName ?? ''} ${row.lastName ?? ''}`.trim(),
    isActive: row.isActive,
    email: row.email ?? undefined,
    phone: row.phone ?? undefined,
    country: address?.country ?? undefined,
    city: address?.city ?? undefined,
    postalCode: address?.postalCode ?? undefined,
    streetName: address?.streetName ?? undefined,
    streetNumber: address?.streetNumber ?? undefined,
    unit: address?.unit ?? undefined,
    coordinates: address?.coordinates == null ? undefined : [address.coordinates.latitude, address.coordinates.longitude],
  }
  return Object.fromEntries(Object.entries(document).filter(([, value]) => value !== undefined)) as TypesenseContact
}

/** `since` comes from `typesense_sync` (timestamptz); the contact columns are UTC `timestamp`s. */
const utc = (since: Date): SQL => sql`(${since.toISOString()}::timestamptz at time zone 'utc')`

async function* batches<T extends { uuid: string }>(read: (after: string | null) => Promise<T[]>): AsyncIterable<T[]> {
  let after: string | null = null
  while (true) {
    const rows = await read(after)
    if (rows.length > 0) {
      yield rows
    }
    if (rows.length < BATCH_SIZE) {
      return
    }
    after = rows.at(-1)!.uuid
  }
}

export function contactCollector(db: DrizzleExecutor): Collector<TypesenseContact> {
  const alive = (where: SQL | undefined) => (after: string | null) =>
    db.select().from(contact)
      .where(and(isNull(contact.deletedAt), where, after === null ? undefined : gt(contact.uuid, after)))
      .orderBy(asc(contact.uuid))
      .limit(BATCH_SIZE)

  return {
    async* fetchAll() {
      for await (const rows of batches(alive(undefined))) {
        yield rows.map(toTypesenseContact)
      }
    },
    async* fetchChanged(since) {
      for await (const rows of batches(alive(gte(contact.updatedAt, utc(since))))) {
        yield rows.map(toTypesenseContact)
      }
    },
    async* fetchRemovedIds(since) {
      const removed = (after: string | null) =>
        db.select({ uuid: contact.uuid }).from(contact)
          .where(and(isNotNull(contact.deletedAt), gte(contact.deletedAt, utc(since)), after === null ? undefined : gt(contact.uuid, after)))
          .orderBy(asc(contact.uuid))
          .limit(BATCH_SIZE)
      for await (const rows of batches(removed)) {
        yield rows.map(row => row.uuid)
      }
    },
  }
}
