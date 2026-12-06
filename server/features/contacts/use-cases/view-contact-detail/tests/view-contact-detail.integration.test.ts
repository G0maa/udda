import { drizzle } from 'drizzle-orm/node-postgres'
import pg from 'pg'
import { afterAll, afterEach, describe, expect, it } from 'vitest'
import * as schema from '~~/db/drizzle/schema'
import { TEST_DATABASE_URL } from '~~/test/support/env'
import { type ContactValues, insertContact } from '../../../contact.repository'
import { findContact } from '../view-contact-detail.repository'

const pool = new pg.Pool({ connectionString: TEST_DATABASE_URL })
const db = drizzle({ client: pool, schema })
const created: string[] = []

const empty: ContactValues = { firstName: null, lastName: null, email: null, phone: null, address: null, discount: null, balance: null, birthDate: null, fileUuid: null, avatarUuid: null }

afterEach(async () => {
  await pool.query('DELETE FROM contact WHERE uuid = ANY($1)', [created.splice(0)])
})

afterAll(async () => {
  await pool.end()
})

describe('view contact detail repository', () => {
  it('hides soft-deleted contacts', async () => {
    const uuid = await insertContact(db, { ...empty, firstName: 'Bart' })
    created.push(uuid)

    expect(await findContact(db, uuid)).not.toBeNull()
    await pool.query('UPDATE contact SET deleted_at = now() WHERE uuid = $1', [uuid])
    expect(await findContact(db, uuid)).toBeNull()
  })
})
