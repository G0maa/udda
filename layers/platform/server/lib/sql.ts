import type pg from 'pg'

/**
 * pg-boss's `db` shape: raw SQL with `$1` placeholders on one specific connection or transaction.
 * Event subscribers, job enqueues and realtime pings take one, so they commit with the caller's change.
 */
export interface SqlExecutor {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- matches pg-boss's IDatabase
  executeSql(text: string, values?: unknown[]): Promise<{ rows: any[] }>
}

export function executorFor(queryable: pg.Pool | pg.PoolClient | pg.Client): SqlExecutor {
  return { executeSql: (text, values) => queryable.query(text, values) }
}
