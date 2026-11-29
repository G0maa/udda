import { jetstream, jetstreamManager, type JetStreamClient } from '@nats-io/jetstream'
import type { NatsConnection } from '@nats-io/transport-node'
import type { CloudEvent } from './cloud-event'

/** JetStream durations are nanoseconds. */
const NS_PER_MS = 1_000_000

export interface OutboundStreamOptions {
  name: string
  subjects: string[]
  /** Republishing a message id inside this window is dropped by the server. */
  duplicateWindowMs: number
}

export const UDDA_EVENTS_STREAM: OutboundStreamOptions = { name: 'UDDA_EVENTS', subjects: ['udda.>'], duplicateWindowMs: 120_000 }

/** Idempotent; run by `cli.mjs migrate` (never on app startup). */
export async function ensureOutboundStream(nc: NatsConnection, options: OutboundStreamOptions): Promise<void> {
  const jsm = await jetstreamManager(nc)
  const config = { subjects: options.subjects, duplicate_window: options.duplicateWindowMs * NS_PER_MS }

  try {
    await jsm.streams.info(options.name)
    await jsm.streams.update(options.name, config)
  }
  catch (error) {
    if (!String(error).includes('stream not found')) {
      throw error
    }
    await jsm.streams.add({ name: options.name, ...config })
  }
}

export function outboundClient(nc: NatsConnection): JetStreamClient {
  return jetstream(nc)
}

export async function publishOutbound(js: JetStreamClient, subject: string, event: CloudEvent): Promise<{ duplicate: boolean, seq: number }> {
  const ack = await js.publish(subject, JSON.stringify(event), { msgID: event.id })
  return { duplicate: ack.duplicate, seq: ack.seq }
}
