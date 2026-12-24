import { randomUUID } from 'node:crypto'
import { drizzle } from 'drizzle-orm/node-postgres'
import pg from 'pg'
import { afterAll, afterEach, describe, expect, it } from 'vitest'
import * as schema from '~~/server/db/schema'
import { TEST_DATABASE_URL } from '~~/test/support/env'
import { confirmedFileExists, findFile } from '../../../file.repository'
import { FileUuid } from '../../../file.schemas'
import { confirmFileUpload } from '../confirm-file-upload.repository'

const pool = new pg.Pool({ connectionString: TEST_DATABASE_URL })
const db = drizzle({ client: pool, schema })
const created: FileUuid[] = []

async function newFile(): Promise<FileUuid> {
  const uuid = FileUuid.parse(randomUUID())
  await db.insert(schema.file).values({ uuid, name: 'avatar.png', mimeType: 'image/png', key: `test/${uuid}.png`, uploaderUuid: null })
  created.push(uuid)
  return uuid
}

afterEach(async () => {
  await pool.query('DELETE FROM file WHERE uuid = ANY($1)', [created.splice(0)])
})

afterAll(async () => {
  await pool.end()
})

describe('confirm file upload repository', () => {
  it('confirms an upload with its blur hash', async () => {
    const uuid = await newFile()

    expect(await confirmedFileExists(db, uuid)).toBe(false)
    expect(await confirmFileUpload(db, uuid, 'LKO2?U%2Tw=w')).toBe(true)
    expect(await findFile(db, uuid)).toMatchObject({ isUploadConfirmed: true, blurHash: 'LKO2?U%2Tw=w' })
    expect(await confirmedFileExists(db, uuid)).toBe(true)
  })

  it('reports an unknown file', async () => {
    expect(await confirmFileUpload(db, FileUuid.parse(randomUUID()), null)).toBe(false)
  })
})
