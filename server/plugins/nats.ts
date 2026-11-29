import { closeNatsConnection } from '~~/layers/platform/server/lib/broker'

// App plugins register after the platform's jobs.ts: pg-boss stops first (an active outbound.publish job may still publish), then NATS drains.
export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hook('close', async () => {
    await closeNatsConnection()
  })
})
