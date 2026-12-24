import { type SQL, sql } from 'drizzle-orm'
import type { SqlExecutor } from './sql'

/** A Drizzle database or transaction, any schema (drizzle-orm is an optional peer of the platform). */
export interface DrizzleExecuteTarget {
  execute(query: SQL): Promise<{ rows: unknown[] }>
}

/** `rollback` sets a transaction apart from the database, where each statement would commit on its own. */
export interface DrizzleTransaction extends DrizzleExecuteTarget {
  rollback(): never
}

/** Converts pg-style `$1` placeholders into a Drizzle SQL object (Drizzle has no public text+values API). */
export function toSql(text: string, values: unknown[]): SQL {
  const parts = text.split(/\$(\d+)/)

  return sql.join(parts.map((part, index) => (index % 2 === 0 ? sql.raw(part) : sql`${values[Number(part) - 1]}`)))
}

/** The transaction as pg-boss's `db`: events, enqueues and realtime pings commit with it. */
export function toSqlExecutor(target: DrizzleExecuteTarget): SqlExecutor {
  return {
    executeSql: async (text, values = []) => ({ rows: (await target.execute(toSql(text, values))).rows }),
  }
}
