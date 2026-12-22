import { PgDialect } from 'drizzle-orm/pg-core'
import { describe, expect, it } from 'vitest'
import { toSql } from '../drizzle'

describe('toSql', () => {
  it('turns pg-style placeholders into Drizzle parameters', () => {
    const query = new PgDialect().sqlToQuery(toSql('SELECT $1::int, $2::text, $1::int', [7, 'a']))

    expect(query.sql).toBe('SELECT $1::int, $2::text, $3::int')
    expect(query.params).toEqual([7, 'a', 7])
  })
})
