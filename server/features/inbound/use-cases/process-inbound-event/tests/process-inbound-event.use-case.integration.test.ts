import { randomUUID } from 'node:crypto'
import { configureNotifications } from '@udda/notifications/server/notifications.config'
import { registerNotificationSubscribers } from '@udda/notifications/server/notifications.subscribers'
import { drizzle } from 'drizzle-orm/node-postgres'
import pg from 'pg'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import * as schema from '~~/server/db/schema'
import { closeBoss } from '~~/layers/platform/server/utils/jobs'
import { prepareJobInfrastructure } from '~~/test/support/jobs'
import { resetNotifications } from '~~/test/support/notification-fixtures'
import { TEST_DATABASE_URL } from '~~/test/support/env'
import { notificationTypes } from '../../../../notifications/notification-types'
import { receiveInboundEvent } from '../../receive-inbound-event/receive-inbound-event.use-case'
import { InvalidInboundEventError } from '~~/layers/platform/server/lib/inbound/inbox'
import { deleteContacts } from '~~/test/support/contacts'
import { registerSubscribers } from '../../../../../events/app.subscribers'
import { PARTNER_CONTACT_CREATED } from '../partner-events'
import { processInboundEvent } from '../process-inbound-event.use-case'

const pool = new pg.Pool({ connectionString: TEST_DATABASE_URL })
const db = drizzle({ client: pool, schema })

vi.stubGlobal('useRuntimeConfig', () => ({ role: 'web', environment: 'test', databaseUrl: TEST_DATABASE_URL, jobs: { schema: 'boss', poolSize: 1 } }))

const contacts: string[] = []

async function count(query: string, values: unknown[]): Promise<number> {
  return (await pool.query<{ count: number }>(query, values)).rows[0]!.count
}

beforeAll(async () => {
  await prepareJobInfrastructure()
  configureNotifications({ db, tables: schema.notificationTables, userUuid: schema.user.uuid, types: notificationTypes })
  registerNotificationSubscribers()
  registerSubscribers()
})

beforeEach(async () => {
  await resetNotifications(pool)
  await pool.query(`DELETE FROM boss.job WHERE name IN ('inbound-event.process', 'search.sync', 'outbound.publish', 'notifications.create-user-notifications')`)
})

afterAll(async () => {
  await pool.query(`DELETE FROM platform.inbound_event WHERE source = 'process-test'`)
  await pool.query(`DELETE FROM boss.job WHERE name IN ('search.sync', 'outbound.publish') AND created_on > now() - interval '10 minutes'`)
  await deleteContacts(pool, contacts)
  await closeBoss()
  await pool.end()
})

function partnerContact(id: string, data: Record<string, unknown> = {}) {
  return { id, type: PARTNER_CONTACT_CREATED, source: 'process-test', data: { firstName: 'Partner', lastName: 'Contact', email: `${id}@example.com`, phone: '+32 470 12 34 56', ...data } }
}

describe('inbound events', () => {
  it('stores and enqueues an event once, from either path', async () => {
    const id = `process-${randomUUID()}`

    const first = await receiveInboundEvent(db, partnerContact(id), 'webhook')
    const second = await receiveInboundEvent(db, partnerContact(id), 'broker')

    expect(first.duplicate).toBe(false)
    expect(second.duplicate).toBe(true)
    expect(await count(`SELECT count(*)::int AS count FROM boss.job WHERE name = 'inbound-event.process' AND data->>'inboundEventUuid' = $1`, [first.inboundEventUuid])).toBe(1)
  })

  it('creates one contact and one notification for a partner contact, also when processed twice', async () => {
    const id = `process-${randomUUID()}`
    const { inboundEventUuid } = await receiveInboundEvent(db, partnerContact(id, { email: `${id}@Example.COM` }), 'webhook')

    expect(await processInboundEvent(db, inboundEventUuid!)).toBe('processed')
    expect(await processInboundEvent(db, inboundEventUuid!)).toBe('already-processed')

    const { rows } = await pool.query('SELECT uuid, first_name, phone FROM contact WHERE email = $1', [`${id}@example.com`])
    contacts.push(...rows.map(row => row.uuid))
    expect(rows).toEqual([{ uuid: expect.any(String), first_name: 'Partner', phone: '+32470123456' }])
    const contactUuid = rows[0].uuid

    const { rows: notifications } = await pool.query(`SELECT meta FROM public.notification WHERE type = 'partner.contact.created' AND meta->>'inboundEventId' = $1`, [id])
    expect(notifications).toEqual([{ meta: { contactUuid, name: 'Partner Contact', inboundEventId: id } }])
    expect(await count(`SELECT count(*)::int AS count FROM boss.job WHERE name = 'notifications.create-user-notifications'`, [])).toBe(1)
    // The contact's own subscribers ran in the same transaction: no actor, search sync and outbound event queued.
    expect(await count(`SELECT count(*)::int AS count FROM domain_event_log WHERE subject_id = $1 AND type = 'contact.created' AND user_uuid IS NULL`, [contactUuid])).toBe(1)
    expect(await count(`SELECT count(*)::int AS count FROM boss.job WHERE name = 'search.sync'`, [])).toBe(1)
    expect(await count(`SELECT count(*)::int AS count FROM boss.job WHERE name = 'outbound.publish' AND data->>'subject' = $1`, [`udda.test.contact.${contactUuid}.created`])).toBe(1)
  })

  it('rejects invalid partner data and leaves the inbox row for a retry (the job fails, then dead-letters)', async () => {
    const id = `process-${randomUUID()}`
    const { inboundEventUuid } = await receiveInboundEvent(db, partnerContact(id, { phone: '12345' }), 'webhook')

    await expect(processInboundEvent(db, inboundEventUuid!)).rejects.toBeInstanceOf(InvalidInboundEventError)
    expect(await count('SELECT count(*)::int AS count FROM platform.inbound_event WHERE uuid = $1 AND processed_at IS NULL', [inboundEventUuid])).toBe(1)
    expect(await count('SELECT count(*)::int AS count FROM contact WHERE email = $1', [`${id}@example.com`])).toBe(0)
  })

  it('marks unknown event types as processed without side effects', async () => {
    const { inboundEventUuid } = await receiveInboundEvent(db, { id: `process-${randomUUID()}`, type: 'partner.unknown', source: 'process-test', data: {} }, 'webhook')

    expect(await processInboundEvent(db, inboundEventUuid!)).toBe('ignored')
    expect(await count('SELECT count(*)::int AS count FROM platform.inbound_event WHERE uuid = $1 AND processed_at IS NOT NULL', [inboundEventUuid])).toBe(1)
    expect(await count('SELECT count(*)::int AS count FROM public.notification', [])).toBe(0)
  })
})
