import { customType } from 'drizzle-orm/pg-core'

/** node-postgres returns `timestamptz` as e.g. '2026-05-06 09:08:09.123456+02' (offset included): read as an ISO string. */
export function parseTimestamptz(value: string | Date): string {
  return (typeof value === 'string' ? new Date(value) : value).toISOString()
}

/**
 * `timestamp with time zone` as an ISO 8601 string. Postgres keeps microseconds, the string milliseconds:
 * keyset cursors must use the raw column value, not this one.
 */
export const timestamptzColumn = customType<{ data: string, driverData: string | Date }>({
  dataType: () => 'timestamp with time zone',
  fromDriver: parseTimestamptz,
  toDriver: value => new Date(value).toISOString(),
})
