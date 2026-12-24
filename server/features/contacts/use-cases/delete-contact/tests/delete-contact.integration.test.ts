import { eq } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/node-postgres'
import pg from 'pg'
import { afterAll, afterEach, describe, expect, it } from 'vitest'
import * as schema from '~~/server/db/schema'
import { TEST_DATABASE_URL } from '~~/test/support/env'
import { insertContact } from '../../../contact.repository'
import { softDeleteContact } from '../delete-contact.repository'

const pool = new pg.Pool({ connectionString: TEST_DATABASE_URL })
const db = drizzle({ client: pool, schema })
const created: string[] = []

const empty: typeof schema.contact.$inferInsert = { firstName: null, lastName: null, email: null, phone: null, address: null, discount: null, balance: null, birthDate: null, fileUuid: null, avatarUuid: null }

afterEach(async () => {
  await pool.query('DELETE FROM contact WHERE uuid = ANY($1)', [created.splice(0)])
})

afterAll(async () => {
  await pool.end()
})

describe('delete contact repository', () => {
  it('soft-deletes a contact once', async () => {
    const uuid = await insertContact(db, { ...empty, firstName: 'Bart' })
    created.push(uuid)

    expect(await softDeleteContact(db, uuid)).toBe(true)
    expect(await softDeleteContact(db, uuid)).toBe(false)
    const [row] = await db.select().from(schema.contact).where(eq(schema.contact.uuid, uuid))
    expect(row!.deletedAt).not.toBeNull()
  })

  it('stamps updated_at when it soft-deletes', async () => {
    const uuid = await insertContact(db, { ...empty, firstName: 'Stamp' })
    created.push(uuid)
    await new Promise(resolve => setTimeout(resolve, 20))

    await softDeleteContact(db, uuid)

    const [row] = await db.select().from(schema.contact).where(eq(schema.contact.uuid, uuid))
    expect(row!.updatedAt > row!.createdAt).toBe(true)
    expect(row!.deletedAt).toBe(row!.updatedAt)
  })
})
