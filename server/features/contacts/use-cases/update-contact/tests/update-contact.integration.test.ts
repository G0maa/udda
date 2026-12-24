import { eq } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/node-postgres'
import pg from 'pg'
import { afterAll, afterEach, describe, expect, it } from 'vitest'
import * as schema from '~~/server/db/schema'
import { TEST_DATABASE_URL } from '~~/test/support/env'
import { type ContactValues, insertContact } from '../../../contact.repository'
import { ContactUuid } from '../../../contact.schemas'
import { updateContactRow } from '../update-contact.repository'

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

describe('update contact repository', () => {
  it('updates and reports a missing row', async () => {
    const uuid = await insertContact(db, { ...empty, firstName: 'C' })
    created.push(uuid)

    expect(await updateContactRow(db, uuid, { ...empty, firstName: 'Cleo', isActive: false })).toBe(true)
    const [row] = await db.select().from(schema.contact).where(eq(schema.contact.uuid, uuid))
    expect(row!.isActive).toBe(false)
    expect(await updateContactRow(db, ContactUuid.parse('00000000-0000-4000-8000-000000000000'), { ...empty, isActive: true })).toBe(false)
  })

  it('stamps updated_at when it updates', async () => {
    const uuid = await insertContact(db, { ...empty, firstName: 'Stamp' })
    created.push(uuid)
    await new Promise(resolve => setTimeout(resolve, 20))

    await updateContactRow(db, uuid, { ...empty, firstName: 'Stamped', isActive: true })

    const [row] = await db.select().from(schema.contact).where(eq(schema.contact.uuid, uuid))
    expect(row!.updatedAt > row!.createdAt).toBe(true)
  })

  it('writes a UTC updatedAt whatever the session time zone', async () => {
    const cairo = new pg.Pool({ connectionString: TEST_DATABASE_URL, options: '-c TimeZone=Africa/Cairo' })
    const cairoDb = drizzle({ client: cairo, schema })

    try {
      const uuid = await insertContact(db, { ...empty, firstName: 'Dirk' })
      created.push(uuid)

      const before = Date.now()
      expect(await updateContactRow(cairoDb, uuid, { ...empty, firstName: 'Dirk', isActive: true })).toBe(true)
      const [row] = await cairoDb.select().from(schema.contact).where(eq(schema.contact.uuid, uuid))
      expect(Math.abs(new Date(row!.updatedAt).getTime() - before)).toBeLessThan(5_000)
    }
    finally {
      await cairo.end()
    }
  })
})
