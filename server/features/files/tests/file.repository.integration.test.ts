import { randomUUID } from 'node:crypto'
import { drizzle } from 'drizzle-orm/node-postgres'
import pg from 'pg'
import { afterAll, afterEach, describe, expect, it } from 'vitest'
import * as schema from '~~/server/db/schema'
import { TEST_DATABASE_URL } from '~~/test/support/env'
import { confirmedFileExists, findFile, findFiles } from '../file.repository'
import { FileUuid } from '../file.schemas'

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

describe('file repository', () => {
  it('reports an unknown file', async () => {
    expect(await findFile(db, FileUuid.parse(randomUUID()))).toBeNull()
  })

  it('reports a file as confirmed only after its upload is confirmed', async () => {
    const uuid = await newFile()

    expect(await confirmedFileExists(db, uuid)).toBe(false)
    await pool.query('UPDATE file SET is_upload_confirmed = true WHERE uuid = $1', [uuid])
    expect(await confirmedFileExists(db, uuid)).toBe(true)
  })

  it('hides soft-deleted files', async () => {
    const uuid = await newFile()
    await pool.query('UPDATE file SET is_upload_confirmed = true, deleted_at = now() WHERE uuid = $1', [uuid])

    expect(await findFile(db, uuid)).toBeNull()
    expect(await confirmedFileExists(db, uuid)).toBe(false)
  })

  it('finds several files at once', async () => {
    const [a, b] = [await newFile(), await newFile()]

    expect((await findFiles(db, [a, b, FileUuid.parse(randomUUID())])).map(row => row.uuid).sort()).toEqual([a, b].sort())
    expect(await findFiles(db, [])).toEqual([])
  })
})
