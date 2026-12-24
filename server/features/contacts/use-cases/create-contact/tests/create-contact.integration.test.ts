import { randomUUID } from 'node:crypto'
import { eq } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/node-postgres'
import pg from 'pg'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import * as schema from '~~/server/db/schema'
import { deleteContacts } from '~~/test/support/contacts'
import { TEST_DATABASE_URL } from '~~/test/support/env'
import { FileUuid } from '../../../../files/file.schemas'
import { contactWithEveryField } from '../../../tests/contact-fixtures'
import { createContact } from '../create-contact.use-case'

const pool = new pg.Pool({ connectionString: TEST_DATABASE_URL })
const db = drizzle({ client: pool, schema })
const created: string[] = []
const fileUuid = FileUuid.parse(randomUUID())
const avatarUuid = FileUuid.parse(randomUUID())

beforeAll(async () => {
  await pool.query(`INSERT INTO file (uuid, name, mime_type, key, is_upload_confirmed)
    SELECT uuid, 'cv.pdf', 'application/pdf', 'test/cv.pdf', true FROM unnest($1::uuid[]) AS uuid`, [[fileUuid, avatarUuid]])
})

afterAll(async () => {
  await deleteContacts(pool, created)
  await pool.query('DELETE FROM file WHERE uuid = ANY($1)', [[fileUuid, avatarUuid]])
  await pool.end()
})

describe('create contact', () => {
  it('stores every input field', async () => {
    const input = contactWithEveryField(fileUuid, avatarUuid)

    const { uuid } = await createContact(db, input, null)
    created.push(uuid)

    const [row] = await db.select().from(schema.contact).where(eq(schema.contact.uuid, uuid))
    expect(row).toMatchObject({ ...input, discount: 125000 })
  })
})
