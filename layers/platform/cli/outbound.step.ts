import { connect } from '@nats-io/transport-node'
import { ensureOutboundStream, type OutboundStreamOptions } from '../server/lib/outbound/publisher'
import { requireEnv } from './command'
import type { MigrateStep } from './migrate.command'

/** The `migrate` step for the JetStream streams of events sent to other services. */
export function outboundStreamsStep(streams: readonly OutboundStreamOptions[]): MigrateStep {
  return async (env) => {
    const nc = await connect({ servers: requireEnv(env, 'NUXT_NATS_URL'), name: 'udda-cli-migrate' })
    try {
      for (const stream of streams) {
        await ensureOutboundStream(nc, stream)
      }
    }
    finally {
      await nc.drain()
    }
    return `outbound: ${streams.map(stream => stream.name).join(', ')}`
  }
}
