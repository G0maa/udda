import { randomUUID } from 'node:crypto'
import { and, eq } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/node-postgres'
import pg from 'pg'
import { afterAll, afterEach, describe, expect, it } from 'vitest'
import * as schema from '~~/server/db/schema'
import { TEST_DATABASE_URL } from '~~/test/support/env'
import { insertContact } from '../contact.repository'
import { FileUuid } from '../../files/file.schemas'
import type { ContactUuid } from '../contact.schemas'

const pool = new pg.Pool({ connectionString: TEST_DATABASE_URL })
const db = drizzle({ client: pool, schema })
const created: string[] = []

const empty: typeof schema.contact.$inferInsert = { firstName: null, lastName: null, email: null, phone: null, address: null, discount: null, balance: null, birthDate: null, fileUuid: null, avatarUuid: null }
const files: string[] = []

const readContact = async (executor: typeof db, uuid: ContactUuid) => (await executor.select().from(schema.contact).where(eq(schema.contact.uuid, uuid)))[0]!

afterEach(async () => {
  await pool.query('DELETE FROM contact WHERE uuid = ANY($1)', [created.splice(0)])
  await pool.query('DELETE FROM file WHERE uuid = ANY($1)', [files.splice(0)])
})

afterAll(async () => {
  await pool.end()
})

describe('contact repository', () => {
  it('round-trips every field', async () => {
    const fileUuid = FileUuid.parse(randomUUID())
    files.push(fileUuid)
    await pool.query(`INSERT INTO file (uuid, name, mime_type, key, is_upload_confirmed) VALUES ($1, 'cv.pdf', 'application/pdf', 'test/cv.pdf', true)`, [fileUuid])
    const uuid = await insertContact(db, {
      firstName: 'An', lastName: 'Peeters', email: 'an@example.com', phone: '+32470123456',
      address: { placeName: null, placeId: null, country: 'Belgium', countryCode: 'BE', city: 'Gent', postalCode: '9000', streetName: 'Veldstraat', streetNumber: '1', unit: null, coordinates: null },
      discount: 125000, balance: { amount: 990, currency: 'USD', precision: 2 }, birthDate: '1990-05-17', fileUuid, avatarUuid: fileUuid,
    })
    created.push(uuid)

    const row = await readContact(db, uuid)
    expect(row).toMatchObject({ uuid, firstName: 'An', discount: 125000, birthDate: '1990-05-17', isActive: true, deletedAt: null, fileUuid, avatarUuid: fileUuid })
    expect(row.balance).toEqual({ amount: 990, currency: 'USD', precision: 2 })
    expect(row.createdAt).toMatch(/Z$/)
  })

  it('finds a row by the timestamp it returned', async () => {
    const uuid = await insertContact(db, { ...empty, firstName: 'Exact' })
    created.push(uuid)
    const row = await readContact(db, uuid)
    const found = await db.select({ uuid: schema.contact.uuid }).from(schema.contact)
      .where(and(eq(schema.contact.uuid, uuid), eq(schema.contact.updatedAt, row.updatedAt)))
    expect(found).toEqual([{ uuid }])
  })

  it('stores timestamps with a time zone at millisecond precision', async () => {
    const { rows } = await pool.query(`SELECT DISTINCT data_type, datetime_precision FROM information_schema.columns
      WHERE table_schema = 'public' AND data_type LIKE 'timestamp%'
      AND table_name IN ('contact', 'export', 'file', 'user', 'role', 'domain_event_log', 'typesense_sync', 'notification', 'user_notification')`)
    expect(rows).toEqual([{ data_type: 'timestamp with time zone', datetime_precision: 3 }])
  })

  it('writes UTC timestamps whatever the session time zone', async () => {
    const cairo = new pg.Pool({ connectionString: TEST_DATABASE_URL, options: '-c TimeZone=Africa/Cairo' })
    const cairoDb = drizzle({ client: cairo, schema })

    try {
      const before = Date.now()
      const uuid = await insertContact(cairoDb, { ...empty, firstName: 'Dirk' })
      created.push(uuid)

      const row = await readContact(cairoDb, uuid)
      expect(Math.abs(new Date(row.createdAt).getTime() - before)).toBeLessThan(5_000)
      expect(Math.abs(new Date(row.updatedAt).getTime() - before)).toBeLessThan(5_000)
    }
    finally {
      await cairo.end()
    }
  })
})
