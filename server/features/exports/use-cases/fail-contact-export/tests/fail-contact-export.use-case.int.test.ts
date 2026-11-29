import { drizzle } from 'drizzle-orm/node-postgres'
import pg from 'pg'
import { afterAll, describe, expect, it } from 'vitest'
import * as schema from '~~/db/drizzle/schema'
import { TEST_DATABASE_URL } from '~~/test/support/env'
import { insertContactExport } from '../../request-contact-export/request-contact-export.repository'
import { failContactExport } from '../fail-contact-export.use-case'

const pool = new pg.Pool({ connectionString: TEST_DATABASE_URL })
const db = drizzle({ client: pool, schema })
const created: string[] = []

afterAll(async () => {
  await pool.query('DELETE FROM domain_event_log WHERE subject_id = ANY($1)', [created])
  await pool.query('DELETE FROM export WHERE uuid = ANY($1)', [created])
  await pool.end()
})

describe('failContactExport (dead-letter consumer)', () => {
  it('marks a created export failed once, with the error and an export.failed event', async () => {
    const { rows: [admin] } = await pool.query(`SELECT uuid FROM "user" WHERE user_id = 'test-admin'`)
    const exportUuid = await insertContactExport(db, admin.uuid)
    created.push(exportUuid)

    expect(await failContactExport(db, { exportUuid, userUuid: admin.uuid }, 'S3 down')).toBe('failed')
    expect(await failContactExport(db, { exportUuid, userUuid: admin.uuid }, 'S3 down')).toBe('already-finished')

    const { rows: [row] } = await pool.query('SELECT status, error_message FROM export WHERE uuid = $1', [exportUuid])
    expect(row).toEqual({ status: 'failed', error_message: 'S3 down' })
    const { rows: events } = await pool.query('SELECT type, content FROM domain_event_log WHERE subject_id = $1', [exportUuid])
    expect(events).toEqual([{ type: 'export.failed', content: { exportUuid, requestedByUserUuid: admin.uuid, errorMessage: 'S3 down' } }])
  })
})
