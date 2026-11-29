import { randomUUID } from 'node:crypto'
import { drizzle } from 'drizzle-orm/node-postgres'
import pg from 'pg'
import { afterAll, afterEach, describe, expect, it } from 'vitest'
import * as schema from '~~/db/drizzle/schema'
import { TEST_DATABASE_URL } from '~~/test/support/env'
import { confirmedFileExists, confirmFileUpload, findFile, findFiles, insertFile } from './file.repository'

const pool = new pg.Pool({ connectionString: TEST_DATABASE_URL })
const db = drizzle({ client: pool, schema })
const created: string[] = []

async function newFile(): Promise<string> {
  const uuid = randomUUID()
  await insertFile(db, { uuid, name: 'avatar.png', mimeType: 'image/png', key: `test/${uuid}.png`, uploaderUuid: null })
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
  it('round-trips a new file as unconfirmed', async () => {
    const uuid = await newFile()

    expect(await findFile(db, uuid)).toMatchObject({ uuid, name: 'avatar.png', mimeType: 'image/png', key: `test/${uuid}.png`, isUploadConfirmed: false, variants: [], blurHash: null })
  })

  it('confirms an upload with its blur hash', async () => {
    const uuid = await newFile()

    expect(await confirmedFileExists(db, uuid)).toBe(false)
    expect(await confirmFileUpload(db, uuid, 'LKO2?U%2Tw=w')).toBe(true)
    expect(await findFile(db, uuid)).toMatchObject({ isUploadConfirmed: true, blurHash: 'LKO2?U%2Tw=w' })
    expect(await confirmedFileExists(db, uuid)).toBe(true)
  })

  it('reports an unknown file', async () => {
    expect(await confirmFileUpload(db, randomUUID(), null)).toBe(false)
    expect(await findFile(db, randomUUID())).toBeNull()
  })

  it('hides soft-deleted files', async () => {
    const uuid = await newFile()
    await confirmFileUpload(db, uuid, null)
    await pool.query('UPDATE file SET deleted_at = now() WHERE uuid = $1', [uuid])

    expect(await findFile(db, uuid)).toBeNull()
    expect(await confirmedFileExists(db, uuid)).toBe(false)
  })

  it('finds several files at once', async () => {
    const [a, b] = [await newFile(), await newFile()]

    expect((await findFiles(db, [a, b, randomUUID()])).map(row => row.uuid).sort()).toEqual([a, b].sort())
    expect(await findFiles(db, [])).toEqual([])
  })
})
