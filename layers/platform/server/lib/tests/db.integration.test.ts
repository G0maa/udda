import { describe, expect, it } from 'vitest'
import { createPool } from '../db'

describe('createPool', () => {
  it('connects to Postgres', async () => {
    const pool = createPool(process.env.DATABASE_URL ?? 'postgres://postgres:password@localhost:55432/udda')

    try {
      const { rows } = await pool.query<{ ok: number }>('SELECT 1 AS ok')
      expect(rows[0]?.ok).toBe(1)
    }
    finally {
      await pool.end()
    }
  })

  it('rejects an empty connection string', () => {
    expect(() => createPool('')).toThrowError('Database URL is not configured')
  })
})
