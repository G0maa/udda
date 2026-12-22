import { sql } from 'drizzle-orm'
import { customType } from 'drizzle-orm/pg-core'

/** node-postgres returns `timestamptz` as e.g. '2026-05-06 09:08:09.123+02' (offset included): read as an ISO string. */
export function parseTimestamptz(value: string | Date): string {
  return (typeof value === 'string' ? new Date(value) : value).toISOString()
}

/**
 * `timestamp(3) with time zone` as an ISO 8601 string: the column holds exactly the value the API returns. Custom
 * because Drizzle's `mode: 'string'` returns Postgres text, which `z.iso.datetime()` rejects.
 */
export const timestamptzColumn = customType<{ data: string, driverData: string | Date }>({
  dataType: () => 'timestamp(3) with time zone',
  fromDriver: parseTimestamptz,
  toDriver: value => new Date(value).toISOString(),
})

export const timestamps = {
  createdAt: timestamptzColumn('created_at').default(sql`now()`).notNull(),
  updatedAt: timestamptzColumn('updated_at').default(sql`now()`).$onUpdate(() => sql`now()`).notNull(),
}
