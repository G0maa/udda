import { fileURLToPath } from 'node:url'
import { jetstream, jetstreamManager } from '@nats-io/jetstream'
import { connect, type NatsConnection } from '@nats-io/transport-node'
import { $fetch, setup } from '@nuxt/test-utils/e2e'
import pg from 'pg'
import type { PgBoss } from 'pg-boss'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createBoss } from '../../layers/platform/server/lib/jobs/boss'
import { UDDA_EVENTS_STREAM } from '../../layers/platform/server/lib/outbound/publisher'
import { deleteContacts } from '../support/contacts'
import { TEST_DATABASE_URL, USERS } from '../support/env'
import { configureTestEnv } from './fixtures'
import { startWorkerProcess } from './role-process'

const auth = await configureTestEnv()
const pool = new pg.Pool({ connectionString: TEST_DATABASE_URL })
const contacts: string[] = []
let headers: Record<string, string>
let worker: Awaited<ReturnType<typeof startWorkerProcess>>
let nc: NatsConnection
let boss: PgBoss

await setup({ rootDir: fileURLToPath(new URL('../..', import.meta.url)), server: true, build: true, setupTimeout: 300_000 })

const emptyContact = {
  firstName: null, lastName: null, email: null, phone: null, address: null, discount: null, balance: null, birthDate: null, fileUuid: null, avatarUuid: null,
}

interface Received { subject: string, event: { specversion: string, id: string, type: string, source: string, subject: string, data: { uuid: string } } }

/** Everything the stream holds for one contact, oldest first (an ephemeral ordered consumer). */
async function messagesFor(contactUuid: string): Promise<Received[]> {
  const consumer = await jetstream(nc).consumers.get(UDDA_EVENTS_STREAM.name, { filter_subjects: [`udda.*.contact.${contactUuid}.>`] })
  const pending = (await consumer.info()).num_pending
  const received: Received[] = []
  if (pending === 0) {
    return received
  }
  for await (const message of await consumer.fetch({ max_messages: pending, expires: 2_000 })) {
    received.push({ subject: message.subject, event: message.json() })
    if (received.length === pending) {
      break
    }
  }
  return received
}

async function eventually(contactUuid: string, count: number): Promise<Received[]> {
  const deadline = Date.now() + 10_000
  let received = await messagesFor(contactUuid)
  while (received.length < count && Date.now() < deadline) {
    await new Promise(resolve => setTimeout(resolve, 250))
    received = await messagesFor(contactUuid)
  }
  return received
}

beforeAll(async () => {
  headers = { authorization: `Bearer ${await auth.sign(USERS.admin)}` }
  nc = await connect({ servers: process.env.NUXT_NATS_URL ?? 'nats://localhost:54222' })
  boss = await createBoss({ connectionString: TEST_DATABASE_URL, schema: 'boss', applicationName: 'udda-e2e-outbound', max: 1, supervise: false }).start()
  worker = await startWorkerProcess()
}, 60_000)

afterAll(async () => {
  await worker.stop()
  const jsm = await jetstreamManager(nc)
  for (const contactUuid of contacts) {
    await jsm.streams.purge(UDDA_EVENTS_STREAM.name, { filter: `udda.*.contact.${contactUuid}.>` })
  }
  await pool.query(`DELETE FROM boss.job WHERE name = 'outbound.publish' AND data->'event'->'data'->>'uuid' = ANY($1)`, [contacts])
  await nc.drain()
  await boss.stop({ graceful: false, close: true })
  await deleteContacts(pool, contacts)
  await pool.end()
  await auth.close()
})

describe('events sent to other services (JetStream)', () => {
  let contactUuid: string

  it('publishes a CloudEvent per create, update and delete, in order', async () => {
    const created = await $fetch<{ uuid: string }>('/api/v1/contacts', { method: 'POST', headers, body: { ...emptyContact, firstName: 'Outbound' } })
    contactUuid = created.uuid
    contacts.push(contactUuid)
    expect(await eventually(contactUuid, 1)).toHaveLength(1)

    await $fetch(`/api/v1/contacts/${contactUuid}`, { method: 'PUT', headers, body: { ...emptyContact, firstName: 'Outbound', isActive: false } })
    await $fetch(`/api/v1/contacts/${contactUuid}`, { method: 'DELETE', headers })

    const received = await eventually(contactUuid, 3)
    expect(received.map(message => message.subject)).toEqual(['created', 'updated', 'deleted'].map(action => `udda.development.contact.${contactUuid}.${action}`))
    expect(received[0]!.event).toMatchObject({ specversion: '1.0', type: 'contact.created', source: 'udda', subject: `contact/${contactUuid}`, data: { uuid: contactUuid } })
    expect(new Set(received.map(message => message.event.id)).size).toBe(3)
  })

  it('does not publish twice when the job runs again for the same event', async () => {
    const { rows: [job] } = await pool.query(
      `SELECT data FROM boss.job WHERE name = 'outbound.publish' AND state = 'completed' AND data->>'subject' LIKE $1`,
      [`%.contact.${contactUuid}.created`],
    )
    const id = await boss.send('outbound.publish', job.data)
    expect(id).not.toBeNull()

    const deadline = Date.now() + 10_000
    let state = ''
    while (state !== 'completed' && Date.now() < deadline) {
      await new Promise(resolve => setTimeout(resolve, 250))
      state = (await pool.query('SELECT state FROM boss.job WHERE id = $1', [id])).rows[0]?.state ?? ''
    }
    expect(state).toBe('completed')
    expect((await messagesFor(contactUuid)).filter(message => message.subject.endsWith('.created'))).toHaveLength(1)
  })
})
