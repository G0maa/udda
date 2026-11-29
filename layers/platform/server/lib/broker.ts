import { hostname } from 'node:os'
import { connect, type NatsConnection } from '@nats-io/transport-node'
import type { NitroApp } from 'nitropack'
import { useRuntimeConfig } from 'nuxt/server'
import { type JetStreamConsumerOptions, startJetStreamConsumer } from './inbound/jetstream'
import { parseRole } from './role'

/** Imported explicitly, not auto-imported: an app without NATS does not install `@nats-io/*`. */
export type BrokerConsumerOptions = Omit<JetStreamConsumerOptions, 'servers' | 'name' | 'log'>

/** Consumer role only: one durable JetStream consumer per process; drained on shutdown. */
export function startBrokerConsumer(nitroApp: NitroApp, options: BrokerConsumerOptions): void {
  const config = useRuntimeConfig()

  if (parseRole(config.role) !== 'consumer') {
    return
  }

  if (config.nats.url === '') {
    throw new Error('NATS URL is not configured (NUXT_NATS_URL)')
  }

  const running = startJetStreamConsumer({
    ...options,
    servers: config.nats.url,
    name: `udda-consumer-${config.replicaName === '' ? hostname() : config.replicaName}`,
    log: (line, error) => (error === undefined ? console.info(line) : console.error(line, error)),
  })

  running
    .then(() => console.info(`[broker] consuming ${options.stream.subjects.join(', ')} as ${options.durable}`))
    .catch((error) => {
      console.error('[broker] consumer failed to start', error)
      process.exit(1)
    })

  nitroApp.hooks.hook('close', async () => {
    await (await running).close()
  })
}

let publisherConnection: Promise<NatsConnection> | undefined

/** One NATS connection per process for publishing (worker role: `outbound.publish`); drained on shutdown. */
export function useNatsConnection(): Promise<NatsConnection> {
  const config = useRuntimeConfig()

  if (config.nats.url === '') {
    throw new Error('NATS URL is not configured (NUXT_NATS_URL)')
  }

  publisherConnection ??= connect({
    servers: config.nats.url,
    name: `udda-publisher-${config.replicaName === '' ? hostname() : config.replicaName}`,
    maxReconnectAttempts: -1,
  })
  return publisherConnection
}

export async function closeNatsConnection(): Promise<void> {
  const connection = publisherConnection
  publisherConnection = undefined
  await (await connection)?.drain()
}
