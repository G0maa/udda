import { randomUUID } from 'node:crypto'
import { jetstream, jetstreamManager } from '@nats-io/jetstream'
import { connect, type NatsConnection } from '@nats-io/transport-node'
import { $fetch, fetch, url } from '@nuxt/test-utils/e2e'
import pg from 'pg'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { signWebhook } from '../../layers/platform/server/lib/inbound/signature'
import { deleteContacts } from '../support/contacts'
import { resetNotifications } from '../support/notification-fixtures'
import { TEST_DATABASE_URL, USERS } from '../support/env'
import { nextEvent, readSse } from '../support/sse'
import { configureTestEnv, loginWithCookie, WEBHOOK_SECRET } from './fixtures'
import { startRoleProcess, startWorkerProcess } from './role-process'
import { setupApp } from './setup-app'

const auth = await configureTestEnv()
const pool = new pg.Pool({ connectionString: TEST_DATABASE_URL })

await setupApp()

let worker: Awaited<ReturnType<typeof startWorkerProcess>>
let consumer: Awaited<ReturnType<typeof startRoleProcess>>
let nc: NatsConnection
const contacts: string[] = []

async function purgePartnerEvents(jsm: Awaited<ReturnType<typeof jetstreamManager>>): Promise<void> {
  try {
    await jsm.streams.info('PARTNER_EVENTS')
  }
  catch {
    return
  }
  await jsm.streams.purge('PARTNER_EVENTS')
}

beforeAll(async () => {
  nc = await connect({ servers: process.env.NUXT_NATS_URL ?? 'nats://localhost:54222' })
  const jsm = await jetstreamManager(nc)
  // An interrupted run leaves unacked broker messages that the consumer would redeliver mid-test.
  await purgePartnerEvents(jsm)
  worker = await startWorkerProcess()
  consumer = await startRoleProcess('consumer')
  const deadline = Date.now() + 30_000

  // The consumer creates the stream and its durable consumer at startup.
  while (true) {
    try {
      await jsm.consumers.info('PARTNER_EVENTS', 'udda-inbox')
      break
    }
    catch (error) {
      if (Date.now() > deadline) {
        throw error
      }
      await new Promise(resolve => setTimeout(resolve, 250))
    }
  }
}, 60_000)

beforeEach(async () => {
  await resetNotifications(pool)
})

afterAll(async () => {
  await worker.stop()
  await consumer.stop()
  await pool.query(`DELETE FROM platform.inbound_event WHERE source = 'e2e-partner'`)
  const jsm = await jetstreamManager(nc)
  for (const contactUuid of contacts) {
    await jsm.streams.purge('UDDA_EVENTS', { filter: `udda.*.contact.${contactUuid}.>` })
  }
  await deleteContacts(pool, contacts)
  await nc.drain()
  await resetNotifications(pool)
  await pool.end()
  await auth.close()
})

function partnerContactBody(id: string, lastName: string): string {
  return JSON.stringify({ specversion: '1.0', id, type: 'partner.contact.created', source: 'e2e-partner', data: { firstName: 'Partner', lastName, email: `${id}@example.com`, phone: null } })
}

async function contactsByEmail(email: string): Promise<string[]> {
  const { rows } = await pool.query('SELECT uuid FROM contact WHERE email = $1', [email])
  contacts.push(...rows.map(row => row.uuid).filter(uuid => !contacts.includes(uuid)))
  return rows.map(row => row.uuid)
}

async function eventually<T>(read: () => Promise<T>, accept: (value: T) => boolean, timeoutMs = 15_000): Promise<T> {
  const deadline = Date.now() + timeoutMs
  let value = await read()
  while (!accept(value) && Date.now() < deadline) {
    await new Promise(resolve => setTimeout(resolve, 250))
    value = await read()
  }
  return value
}

function postWebhook(body: string, signature = signWebhook(WEBHOOK_SECRET, body)) {
  return fetch('/api/webhooks/partner', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-webhook-signature': signature },
    body,
  })
}

describe('signed webhook', () => {
  it('creates the partner contact once, notifies over SSE, and the contact reaches search and the outbound stream', async () => {
    const admin = await loginWithCookie(USERS.admin.sub, USERS.admin.email)
    const me = await (await fetch('/api/me', { headers: { cookie: admin } })).json()
    const controller = new AbortController()
    const events = readSse(await globalThis.fetch(url('/api/realtime'), { headers: { cookie: admin }, signal: controller.signal }))
    await nextEvent(events, event => event.event === 'ready')
    const id = `e2e-${randomUUID()}`
    const lastName = `Webhook${id.slice(4, 12)}`
    const body = partnerContactBody(id, lastName)

    try {
      const first = await postWebhook(body)
      const second = await postWebhook(body)

      expect(first.status).toBe(200)
      expect(await first.json()).toEqual({ received: true, duplicate: false })
      expect(await second.json()).toEqual({ received: true, duplicate: true })

      const message = JSON.parse((await nextEvent(events, event => event.event === 'message', 30_000)).data)
      expect(message.topic).toBe(`user.${me.uuid}.notification.created`)
      const list = await $fetch<{ items: Array<{ message: string }> }>('/api/v1/me/notifications', { headers: { cookie: admin } })
      expect(list.items.map(item => item.message)).toEqual([`Partner added contact Partner ${lastName}`])

      const [contactUuid] = await contactsByEmail(`${id}@example.com`)
      expect(contactUuid).toBeDefined()
      const bearer = { authorization: `Bearer ${await auth.sign(USERS.admin)}` }
      const search = await eventually(
        () => $fetch<{ items: Array<{ uuid: string }> }>(`/api/v1/contacts?search=${lastName}`, { headers: bearer }),
        result => result.items.length > 0,
      )
      expect(search.items.map(item => item.uuid)).toEqual([contactUuid])
      const outbound = await eventually(
        async () => (await (await jetstreamManager(nc)).streams.info('UDDA_EVENTS', { subjects_filter: `udda.*.contact.${contactUuid}.created` })).state.subjects ?? {},
        subjects => Object.keys(subjects).length > 0,
      )
      expect(Object.values(outbound)).toEqual([1])
    }
    finally {
      controller.abort()
    }
  })

  it('rejects a bad signature with 401 and a bad body with 400', async () => {
    const body = partnerContactBody(`e2e-${randomUUID()}`, 'x')
    const unsigned = await postWebhook(body, signWebhook('wrong-secret', body))
    expect(unsigned.status).toBe(401)
    expect((await unsigned.json()).errors[0].code).toBe('invalid_signature')

    const garbage = await postWebhook('not json')
    expect(garbage.status).toBe(400)
    expect((await garbage.json()).errors[0].code).toBe('invalid_inbound_event')
  })
})

describe('JetStream consumer', () => {
  it('creates the contact once even when the event is published twice and also arrives by webhook', async () => {
    const admin = await loginWithCookie(USERS.admin.sub, USERS.admin.email)
    const id = `e2e-${randomUUID()}`
    const body = partnerContactBody(id, 'Broker')
    const js = jetstream(nc)

    // Two publishes with different message ids get past JetStream's own dedupe window: the inbox must catch it.
    await js.publish('partner.events.contacts', body, { msgID: `${id}-1` })
    await js.publish('partner.events.contacts', body, { msgID: `${id}-2` })

    const deadline = Date.now() + 30_000
    let items: Array<{ message: string }> = []

    while (items.length === 0 && Date.now() < deadline) {
      items = (await $fetch<{ items: Array<{ message: string }> }>('/api/v1/me/notifications', { headers: { cookie: admin } })).items
      await new Promise(resolve => setTimeout(resolve, 250))
    }

    expect(items.map(item => item.message)).toEqual(['Partner added contact Partner Broker'])
    const webhook = await postWebhook(body)
    expect(await webhook.json()).toEqual({ received: true, duplicate: true })
    const { rows } = await pool.query('SELECT via FROM platform.inbound_event WHERE event_id = $1', [id])
    expect(rows).toEqual([{ via: 'broker' }])
    await new Promise(resolve => setTimeout(resolve, 1_000))
    expect(consumer.output.join('')).toContain(`partner.events.contacts ${id} → duplicate`)
    expect(await contactsByEmail(`${id}@example.com`)).toHaveLength(1)
  })
})
