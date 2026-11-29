import { startBrokerConsumer } from '~~/layers/platform/server/lib/broker'
import { InvalidInboundEventError, parseInboundEvent } from '~~/layers/platform/server/lib/inbound/inbox'
import { useDrizzle } from '../db/drizzle'
import { receiveInboundEvent } from '../features/inbound/use-cases/receive-inbound-event/receive-inbound-event.use-case'

/** Consumer role: partner events from JetStream go through the same inbox as the webhook; ack after commit. */
export default defineNitroPlugin((nitroApp) => {
  const { inbound } = useRuntimeConfig()

  startBrokerConsumer(nitroApp, {
    stream: { name: 'PARTNER_EVENTS', subjects: ['partner.events.>'] },
    durable: 'udda-inbox',
    ackWaitMs: 10_000,
    maxDeliver: 20,
    isPermanentError: error => error instanceof InvalidInboundEventError,
    handle: async (message) => {
      const event = parseInboundEvent(message.data)
      const result = await receiveInboundEvent(useDrizzle(), event, 'broker')
      console.info(`[broker] ${message.subject} ${event.id} → ${result.duplicate ? 'duplicate' : 'stored'} (delivery ${message.deliveryCount})`)

      // Test hook: committed but not acked yet. Killing the consumer here must not create a duplicate.
      if (Number(inbound.ackDelayMs) > 0) {
        await new Promise(resolve => setTimeout(resolve, Number(inbound.ackDelayMs)))
      }
    },
  })
})
