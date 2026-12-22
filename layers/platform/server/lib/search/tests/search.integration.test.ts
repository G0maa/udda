import { randomUUID } from 'node:crypto'
import { drizzle } from 'drizzle-orm/node-postgres'
import pg from 'pg'
import { afterAll, describe, expect, it } from 'vitest'
import { toSqlExecutor } from '../../drizzle'
import { executorFor } from '../../sql'
import { createSearchClient } from '../client'
import { defineCollection } from '../collection'
import { reindexCollection } from '../reindex'
import { syncCollection } from '../sync'

interface Person { id: string, name: string, isActive: boolean }

const url = process.env.NUXT_SEARCH_URL ?? 'http://localhost:58108'
const client = createSearchClient({ url, apiKey: process.env.NUXT_SEARCH_API_KEY ?? 'udda-typesense-key' })
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL ?? 'postgres://postgres:password@localhost:55432/udda' })
const name = `test_people_${randomUUID().slice(0, 8)}`
const people = defineCollection<Person>({ name, fields: [
  { name: 'name', type: 'string', sort: true, infix: true },
  { name: 'isActive', type: 'bool', optional: true },
] })

let rows: Person[] = [{ id: 'a', name: 'An Peeters', isActive: true }]
let removed: string[] = []
let since: unknown
const collector = {
  async* fetchAll() { yield rows },
  async* fetchChanged(value: Date) {
    since = value
    yield rows
  },
  async* fetchRemovedIds() { yield removed },
}

afterAll(async () => {
  const aliases = await client.aliases().retrieve()
  for (const alias of aliases.aliases.filter(a => a.name === name)) {
    await client.aliases(alias.name).delete()
    await client.collections(alias.collection_name).delete()
  }
  await pool.query('DELETE FROM typesense_sync WHERE collection = $1', [name])
  await pool.end()
})

describe('search sync', () => {
  it('imports everything the first time, then only changes and removals', async () => {
    const db = executorFor(pool)
    expect(await syncCollection({ client, db, collection: people, collector })).toBe('full')
    expect((await client.collections(name).documents().search({ q: 'peet', query_by: 'name' })).found).toBe(1)

    rows = [{ id: 'b', name: 'Bart Janssens', isActive: false }]
    removed = ['a']
    expect(await syncCollection({ client, db, collection: people, collector })).toBe('incremental')
    const all = await client.collections<Person>(name).documents().search({ q: '*', query_by: 'name' })
    expect(all.hits!.map(hit => hit.document.id)).toEqual(['b'])
  })

  it('reads last_synced_at through a Drizzle executor too (a string there, not a Date)', async () => {
    rows = [{ id: 'b', name: 'Bart Janssens', isActive: true }]
    removed = []
    expect(await syncCollection({ client, db: toSqlExecutor(drizzle({ client: pool })), collection: people, collector })).toBe('incremental')
    expect(since).toBeInstanceOf(Date)
  })

  it('reindexes into a new physical collection and swaps the alias', async () => {
    rows = [{ id: 'c', name: 'Cleo', isActive: true }]
    const before = (await client.aliases(name).retrieve()).collection_name
    const result = await reindexCollection({ client, collection: people, collector })
    const after = (await client.aliases(name).retrieve()).collection_name

    expect(after).toBe(result.physicalName)
    expect(after).not.toBe(before)
    expect(result.documents).toBe(1)
    await expect(client.collections(before).retrieve()).rejects.toThrow()
  })
})
