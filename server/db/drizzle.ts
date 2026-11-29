import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres'
import * as schema from '~~/db/drizzle/schema'

export { toSqlExecutor } from '~~/layers/platform/server/lib/drizzle'

export type DrizzleDb = NodePgDatabase<typeof schema>
export type DrizzleTx = Parameters<Parameters<DrizzleDb['transaction']>[0]>[0]
/** What repositories accept: the database or a transaction. */
export type DrizzleExecutor = Pick<DrizzleDb, 'select' | 'insert' | 'update' | 'delete' | 'execute'>

let db: DrizzleDb | undefined

/** Reuses the platform's pg pool: Drizzle adds no connections of its own. */
export function useDrizzle(): DrizzleDb {
  db ??= drizzle({ client: usePg(), schema })
  return db
}
