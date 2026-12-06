import { randomUUID } from 'node:crypto'
import { drizzle } from 'drizzle-orm/node-postgres'
import pg from 'pg'
import { afterAll, describe, expect, it } from 'vitest'
import { toSqlExecutor } from '../../../../../layers/platform/server/lib/drizzle'
import { createSearchClient } from '../../../../../layers/platform/server/lib/search/client'
import { syncCollection } from '../../../../../layers/platform/server/lib/search/sync'
import { insertContact } from '../../contact.repository'
import { contactCollection, type TypesenseContact } from '../contact.collection'
import { contactCollector } from '../contact.collector'

const client = createSearchClient({ url: process.env.NUXT_SEARCH_URL ?? 'http://localhost:58108', apiKey: process.env.NUXT_SEARCH_API_KEY ?? 'udda-typesense-key' })
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL ?? 'postgres://postgres:password@localhost:55432/udda' })
const db = drizzle({ client: pool })
// Own collection name: the dev stack's `contacts` collection stays untouched.
const collection = { ...contactCollection, name: `test_contacts_${randomUUID().slice(0, 8)}` }
const lastName = `Race${randomUUID().slice(0, 8)}`
const created: string[] = []

afterAll(async () => {
  const target = await client.aliases(collection.name).retrieve().catch(() => null)
  if (target !== null) {
    await client.aliases(collection.name).delete()
    await client.collections(target.collection_name).delete()
  }
  await pool.query('DELETE FROM typesense_sync WHERE collection = $1', [collection.name])
  await pool.query('DELETE FROM contact WHERE uuid = ANY($1)', [created])
  await pool.end()
})

const sync = () => syncCollection({ client, db: toSqlExecutor(db), collection, collector: contactCollector(db) })

describe('contact search sync', () => {
  it('picks up an update whose transaction started before a sync and committed after it', async () => {
    const uuid = await insertContact(db, { firstName: 'Before', lastName, email: null, phone: null, address: null, discount: null, balance: null, birthDate: null, fileUuid: null, avatarUuid: null })
    created.push(uuid)
    await sync() // first run: full import

    // A write transaction: `updated_at` is its start time (now()), but the row is only visible at commit.
    const writer = await pool.connect()
    try {
      await writer.query('BEGIN')
      await writer.query(`UPDATE contact SET first_name = 'After', updated_at = (now() at time zone 'utc') WHERE uuid = $1`, [uuid])
      await new Promise(resolve => setTimeout(resolve, 50))
      await sync() // runs while the update is uncommitted: does not see it
      await writer.query('COMMIT')
    }
    finally {
      writer.release()
    }

    await sync() // the sync the writer's own event enqueues, after its commit
    const document = await client.collections<TypesenseContact>(collection.name).documents(uuid).retrieve()
    expect(document.name).toBe(`After ${lastName}`)
  })
})
