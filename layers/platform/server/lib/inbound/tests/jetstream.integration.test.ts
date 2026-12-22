import { randomUUID } from 'node:crypto'
import { jetstream, jetstreamManager } from '@nats-io/jetstream'
import { connect, type NatsConnection } from '@nats-io/transport-node'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { type BrokerMessage, type RunningConsumer, startJetStreamConsumer } from '../jetstream'

const servers = process.env.NUXT_NATS_URL ?? 'nats://localhost:54222'
let nc: NatsConnection

beforeAll(async () => {
  nc = await connect({ servers })
})

afterAll(async () => {
  await nc.drain()
})

async function waitFor(check: () => boolean, timeoutMs = 10_000): Promise<void> {
  const deadline = Date.now() + timeoutMs

  while (!check()) {
    if (Date.now() > deadline) {
      throw new Error('Timed out')
    }
    await new Promise(resolve => setTimeout(resolve, 50))
  }
}

async function withConsumer(handle: (message: BrokerMessage) => Promise<void>, run: (subject: string, consumer: RunningConsumer) => Promise<void>): Promise<void> {
  const id = randomUUID().slice(0, 8)
  const stream = `TEST_${id}`
  const subject = `test.${id}.events`
  const consumer = await startJetStreamConsumer({
    servers,
    name: `test-${id}`,
    stream: { name: stream, subjects: [`test.${id}.>`] },
    durable: 'test',
    ackWaitMs: 2_000,
    maxDeliver: 5,
    nakDelayMs: 100,
    handle,
    isPermanentError: error => error instanceof Error && error.message === 'permanent',
    log: () => {},
  })

  try {
    await run(subject, consumer)
  }
  finally {
    await consumer.close()
    await (await jetstreamManager(nc)).streams.delete(stream)
  }
}

describe('JetStream consumer', () => {
  it('handles and acks each message', async () => {
    const seen: string[] = []

    await withConsumer(async (message) => {
      seen.push(message.data)
    }, async (subject) => {
      const js = jetstream(nc)
      await js.publish(subject, 'a')
      await js.publish(subject, 'b')
      await waitFor(() => seen.length === 2)
    })

    expect(seen).toEqual(['a', 'b'])
  })

  it('redelivers a message whose handler failed', async () => {
    const deliveries: number[] = []

    await withConsumer(async (message) => {
      deliveries.push(message.deliveryCount)
      if (message.deliveryCount === 1) {
        throw new Error('transient')
      }
    }, async (subject) => {
      await jetstream(nc).publish(subject, 'x')
      await waitFor(() => deliveries.length === 2)
    })

    expect(deliveries).toEqual([1, 2])
  })

  it('terminates a message that can never succeed', async () => {
    let calls = 0

    await withConsumer(async () => {
      calls++
      throw new Error('permanent')
    }, async (subject) => {
      await jetstream(nc).publish(subject, 'bad')
      await waitFor(() => calls === 1)
      await new Promise(resolve => setTimeout(resolve, 2_500))
    })

    expect(calls).toBe(1)
  })
})
