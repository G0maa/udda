import { randomUUID } from 'node:crypto'
import { eq } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/node-postgres'
import pg from 'pg'
import { afterAll, afterEach, describe, expect, it } from 'vitest'
import * as schema from '~~/server/db/schema'
import { deleteContacts } from '~~/test/support/contacts'
import { TEST_DATABASE_URL, USERS } from '~~/test/support/env'
import { FileUuid } from '../../../../files/file.schemas'
import { insertContact } from '../../../contact.repository'
import { ContactUuid } from '../../../contact.schemas'
import { contactWithEveryField } from '../../../tests/contact-fixtures'
import { ContactUpdateSchema } from '../update-contact.contract'
import { updateContactRow } from '../update-contact.repository'
import { updateContact } from '../update-contact.use-case'

const pool = new pg.Pool({ connectionString: TEST_DATABASE_URL })
const db = drizzle({ client: pool, schema })
const created: string[] = []
const files: string[] = []

const empty: typeof schema.contact.$inferInsert = { firstName: null, lastName: null, email: null, phone: null, address: null, discount: null, balance: null, birthDate: null, fileUuid: null, avatarUuid: null }

afterEach(async () => {
  await deleteContacts(pool, created.splice(0))
  await pool.query('DELETE FROM file WHERE uuid = ANY($1)', [files.splice(0)])
})

afterAll(async () => {
  await pool.end()
})

describe('update contact', () => {
  it('stores every input field', async () => {
    const fileUuid = FileUuid.parse(randomUUID())
    const avatarUuid = FileUuid.parse(randomUUID())
    files.push(fileUuid, avatarUuid)
    await pool.query(`INSERT INTO file (uuid, name, mime_type, key, is_upload_confirmed)
      SELECT uuid, 'cv.pdf', 'application/pdf', 'test/cv.pdf', true FROM unnest($1::uuid[]) AS uuid`, [files])
    const [admin] = await db.select({ uuid: schema.user.uuid }).from(schema.user).where(eq(schema.user.userId, USERS.admin.sub))
    const uuid = await insertContact(db, {})
    created.push(uuid)
    const input = { ...contactWithEveryField(fileUuid, avatarUuid), uuid, isActive: false }

    await updateContact(db, input, admin!.uuid)

    const [row] = await db.select().from(schema.contact).where(eq(schema.contact.uuid, uuid))
    expect(row).toMatchObject({ ...input, discount: 125000 })
  })

  it('clears a discount', async () => {
    const [admin] = await db.select({ uuid: schema.user.uuid }).from(schema.user).where(eq(schema.user.userId, USERS.admin.sub))
    const uuid = await insertContact(db, { discount: 125000 })
    created.push(uuid)

    await updateContact(db, ContactUpdateSchema.parse({ ...empty, uuid, isActive: true }), admin!.uuid)

    const [row] = await db.select().from(schema.contact).where(eq(schema.contact.uuid, uuid))
    expect(row!.discount).toBeNull()
  })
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
