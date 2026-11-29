import type pg from 'pg'
import { createPool } from '../lib/db'
import { parseRole } from '../lib/role'

let pool: pg.Pool | undefined

export function usePg(): pg.Pool {
  if (pool === undefined) {
    const config = useRuntimeConfig()
    pool = createPool(config.databaseUrl, `udda-${parseRole(config.role)}-app`)
  }

  return pool
}

export async function closePg(): Promise<void> {
  await pool?.end()
  pool = undefined
}
