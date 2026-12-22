import { randomUUID } from 'node:crypto'
import { jetstreamManager } from '@nats-io/jetstream'
import { connect, type NatsConnection } from '@nats-io/transport-node'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { toCloudEvent } from '../cloud-event'
import { ensureOutboundStream, outboundClient, publishOutbound, UDDA_EVENTS_STREAM } from '../publisher'

let nc: NatsConnection
const subject = `udda.test.contact.${randomUUID()}.created`

beforeAll(async () => {
  nc = await connect({ servers: process.env.NUXT_NATS_URL ?? 'nats://localhost:54222' })
})

afterAll(async () => {
  await (await jetstreamManager(nc)).streams.purge(UDDA_EVENTS_STREAM.name, { filter: subject })
  await nc.drain()
})

describe('outbound publisher', () => {
  it('creates the stream idempotently with the duplicate window', async () => {
    await ensureOutboundStream(nc, UDDA_EVENTS_STREAM)
    await ensureOutboundStream(nc, UDDA_EVENTS_STREAM)

    const info = await (await jetstreamManager(nc)).streams.info(UDDA_EVENTS_STREAM.name)
    expect(info.config.subjects).toEqual(['udda.>'])
    expect(info.config.duplicate_window).toBe(120_000 * 1_000_000)
  })

  it('stores one message when the same event is published twice', async () => {
    const event = toCloudEvent({ id: randomUUID(), type: 'contact.created', source: 'test', subject: 'contact/x', data: { uuid: 'x' }, time: new Date().toISOString() })
    const js = outboundClient(nc)

    const first = await publishOutbound(js, subject, event)
    const second = await publishOutbound(js, subject, event)

    expect(first.duplicate).toBe(false)
    expect(second).toEqual({ duplicate: true, seq: first.seq })
    const info = await (await jetstreamManager(nc)).streams.info(UDDA_EVENTS_STREAM.name, { subjects_filter: subject })
    expect(info.state.subjects).toEqual({ [subject]: 1 })
  })
})
