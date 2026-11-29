import { randomUUID } from 'node:crypto'
import { drizzle } from 'drizzle-orm/node-postgres'
import pg from 'pg'
import { afterAll, afterEach, describe, expect, it } from 'vitest'
import * as schema from '~~/db/drizzle/schema'
import { TEST_DATABASE_URL } from '~~/test/support/env'
import { type ContactValues, findContact, insertContact, softDeleteContact, updateContactRow } from './contact.repository'

const pool = new pg.Pool({ connectionString: TEST_DATABASE_URL })
const db = drizzle({ client: pool, schema })
const created: string[] = []

const empty: ContactValues = { firstName: null, lastName: null, email: null, phone: null, address: null, discount: null, balance: null, birthDate: null, fileUuid: null, avatarUuid: null }
const files: string[] = []

afterEach(async () => {
  await pool.query('DELETE FROM contact WHERE uuid = ANY($1)', [created.splice(0)])
  await pool.query('DELETE FROM file WHERE uuid = ANY($1)', [files.splice(0)])
})

afterAll(async () => {
  await pool.end()
})

describe('contact repository', () => {
  it('round-trips every field', async () => {
    const fileUuid = randomUUID()
    files.push(fileUuid)
    await pool.query(`INSERT INTO file (uuid, name, mime_type, key, is_upload_confirmed) VALUES ($1, 'cv.pdf', 'application/pdf', 'test/cv.pdf', true)`, [fileUuid])
    const uuid = await insertContact(db, {
      firstName: 'An', lastName: 'Peeters', email: 'an@example.com', phone: '+32470123456',
      address: { placeName: null, placeId: null, country: 'Belgium', countryCode: 'BE', city: 'Gent', postalCode: '9000', streetName: 'Veldstraat', streetNumber: '1', unit: null, coordinates: null },
      discount: 125000, balance: { amount: 990, currency: 'USD', precision: 2 }, birthDate: '1990-05-17', fileUuid, avatarUuid: fileUuid,
    })
    created.push(uuid)

    const row = await findContact(db, uuid)
    expect(row).toMatchObject({ uuid, firstName: 'An', discount: 125000, birthDate: '1990-05-17', isActive: true, deletedAt: null, fileUuid, avatarUuid: fileUuid })
    expect(row!.balance).toEqual({ amount: 990, currency: 'USD', precision: 2 })
    expect(row!.createdAt).toMatch(/Z$/)
  })

  it('hides soft-deleted contacts', async () => {
    const uuid = await insertContact(db, { ...empty, firstName: 'Bart' })
    created.push(uuid)

    expect(await softDeleteContact(db, uuid)).toBe(true)
    expect(await findContact(db, uuid)).toBeNull()
    expect(await softDeleteContact(db, uuid)).toBe(false)
  })

  it('updates and reports a missing row', async () => {
    const uuid = await insertContact(db, { ...empty, firstName: 'C' })
    created.push(uuid)

    expect(await updateContactRow(db, uuid, { ...empty, firstName: 'Cleo', isActive: false })).toBe(true)
    expect((await findContact(db, uuid))!.isActive).toBe(false)
    expect(await updateContactRow(db, '00000000-0000-4000-8000-000000000000', { ...empty, isActive: true })).toBe(false)
  })

  it('writes UTC timestamps whatever the session time zone', async () => {
    const cairo = new pg.Pool({ connectionString: TEST_DATABASE_URL, options: '-c TimeZone=Africa/Cairo' })
    const cairoDb = drizzle({ client: cairo, schema })

    try {
      const before = Date.now()
      const uuid = await insertContact(cairoDb, { ...empty, firstName: 'Dirk' })
      created.push(uuid)
      await updateContactRow(cairoDb, uuid, { ...empty, firstName: 'Dirk', isActive: true })

      const row = (await findContact(cairoDb, uuid))!
      expect(Math.abs(new Date(row.createdAt).getTime() - before)).toBeLessThan(5_000)
      expect(Math.abs(new Date(row.updatedAt).getTime() - before)).toBeLessThan(5_000)
    }
    finally {
      await cairo.end()
    }
  })
})
