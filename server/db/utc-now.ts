import { sql } from 'drizzle-orm'

/**
 * UTC `timestamp(3) without time zone` columns: `now()` would be cast with the session's TimeZone (the pool does not
 * set one), so writes use the UTC wall time explicitly.
 */
export const utcNow = sql`(now() at time zone 'utc')`
