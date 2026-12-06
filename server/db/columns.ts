import { customType } from 'drizzle-orm/pg-core'

/** node-postgres returns `timestamp` (without time zone) as 'YYYY-MM-DD HH:mm:ss.SSS': the columns hold UTC. */
export function parseUtcTimestamp(value: string | Date): string {
  return typeof value === 'string' ? new Date(`${value.replace(' ', 'T')}Z`).toISOString() : value.toISOString()
}

/** Written without an offset, so `timestamp without time zone` stores the UTC wall time. */
export function formatUtcTimestamp(value: string): string {
  return new Date(value).toISOString().replace('T', ' ').replace('Z', '')
}

/** `timestamp(3)` holding UTC, exposed as an ISO 8601 string. */
export const utcTimestamp = customType<{ data: string, driverData: string | Date }>({
  dataType: () => 'timestamp(3)',
  fromDriver: parseUtcTimestamp,
  toDriver: formatUtcTimestamp,
})

/** `date` as 'YYYY-MM-DD' both ways. */
export const isoDate = customType<{ data: string, driverData: string }>({
  dataType: () => 'date',
  fromDriver: value => value,
  toDriver: value => value,
})
