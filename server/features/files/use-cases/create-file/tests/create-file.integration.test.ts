import { randomUUID } from 'node:crypto'
import { drizzle } from 'drizzle-orm/node-postgres'
import pg from 'pg'
import { afterAll, afterEach, describe, expect, it } from 'vitest'
import * as schema from '~~/server/db/schema'
import { TEST_DATABASE_URL } from '~~/test/support/env'
import { findFile } from '../../../file.repository'
import { FileUuid } from '../../../file.schemas'
import { insertFile } from '../create-file.repository'

const pool = new pg.Pool({ connectionString: TEST_DATABASE_URL })
const db = drizzle({ client: pool, schema })
const created: FileUuid[] = []

afterEach(async () => {
  await pool.query('DELETE FROM file WHERE uuid = ANY($1)', [created.splice(0)])
})

afterAll(async () => {
  await pool.end()
})

describe('create file repository', () => {
  it('round-trips a new file as unconfirmed', async () => {
    const uuid = FileUuid.parse(randomUUID())
    await insertFile(db, { uuid, name: 'avatar.png', mimeType: 'image/png', key: `test/${uuid}.png`, uploaderUuid: null })
    created.push(uuid)

    expect(await findFile(db, uuid)).toMatchObject({ uuid, name: 'avatar.png', mimeType: 'image/png', key: `test/${uuid}.png`, isUploadConfirmed: false, variants: [], blurHash: null })
  })
})
