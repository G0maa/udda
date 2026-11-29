import { AckPolicy, DeliverPolicy, jetstream, jetstreamManager, type JsMsg } from '@nats-io/jetstream'
import { connect, type NatsConnection } from '@nats-io/transport-node'

/** JetStream durations are nanoseconds. */
const NS_PER_MS = 1_000_000

export interface BrokerMessage {
  subject: string
  data: string
  /** 1 on the first delivery. */
  deliveryCount: number
}

export interface JetStreamConsumerOptions {
  servers: string
  /** Connection name (visible in NATS monitoring). */
  name: string
  stream: { name: string, subjects: string[] }
  durable: string
  /** Unacked messages are redelivered after this (e.g. when the consumer died after its commit). */
  ackWaitMs: number
  maxDeliver: number
  nakDelayMs?: number
  /** Resolves after the caller's transaction committed; only then is the message acked. */
  handle(message: BrokerMessage): Promise<void>
  /** Errors that will never succeed (malformed messages): terminate instead of redelivering. */
  isPermanentError(error: unknown): boolean
  log(line: string, error?: unknown): void
}

export interface RunningConsumer {
  close(): Promise<void>
}

/** Idempotent. In production the stream and consumer are infrastructure. */
async function ensureStreamAndConsumer(nc: NatsConnection, options: JetStreamConsumerOptions): Promise<void> {
  const jsm = await jetstreamManager(nc)

  try {
    await jsm.streams.info(options.stream.name)
  }
  catch {
    await jsm.streams.add({ name: options.stream.name, subjects: options.stream.subjects, duplicate_window: 120_000 * NS_PER_MS })
  }

  try {
    await jsm.consumers.info(options.stream.name, options.durable)
  }
  catch {
    await jsm.consumers.add(options.stream.name, {
      durable_name: options.durable,
      ack_policy: AckPolicy.Explicit,
      deliver_policy: DeliverPolicy.All,
      ack_wait: options.ackWaitMs * NS_PER_MS,
      max_deliver: options.maxDeliver,
    })
  }
}

export async function startJetStreamConsumer(options: JetStreamConsumerOptions): Promise<RunningConsumer> {
  const nc = await connect({ servers: options.servers, name: options.name, maxReconnectAttempts: -1 })
  await ensureStreamAndConsumer(nc, options)
  const consumer = await jetstream(nc).consumers.get(options.stream.name, options.durable)
  let stopped = false
  let messages: Awaited<ReturnType<typeof consumer.consume>> | undefined

  async function process(message: JsMsg): Promise<void> {
    try {
      await options.handle({ subject: message.subject, data: message.string(), deliveryCount: message.info.deliveryCount })
      message.ack()
    }
    catch (error) {
      if (options.isPermanentError(error)) {
        options.log(`[broker] terminating ${message.subject} #${message.seq}`, error)
        message.term()
        return
      }

      options.log(`[broker] redelivering ${message.subject} #${message.seq}`, error)
      message.nak(options.nakDelayMs ?? 5_000)
    }
  }

  // One message at a time: the next one is fetched only after the previous was acked.
  const loop = (async () => {
    while (!stopped) {
      messages = await consumer.consume({ max_messages: 1 })

      for await (const message of messages) {
        await process(message)
      }
    }
  })()

  loop.catch(error => options.log('[broker] consume loop failed', error))

  return {
    async close() {
      stopped = true
      messages?.stop()
      await loop.catch(() => {})
      await nc.drain()
    },
  }
}
