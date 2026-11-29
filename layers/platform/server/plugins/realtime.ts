import { createListener } from '../lib/realtime/listener'
import { parseRealtimeMessage, REALTIME_CHANNEL } from '../lib/realtime/publish'
import { parseRole } from '../lib/role'

/** Web role: one LISTEN connection per replica feeding the in-memory hub. */
export default defineNitroPlugin((nitroApp) => {
  const config = useRuntimeConfig()

  if (parseRole(config.role) !== 'web') {
    return
  }

  const hub = useRealtimeHub()
  const listener = createListener({
    connectionString: config.databaseUrl,
    channel: REALTIME_CHANNEL,
    applicationName: 'udda-web-listen',
    onMessage: (raw) => {
      const message = parseRealtimeMessage(raw)
      if (message !== null) {
        hub.dispatch(message)
      }
    },
    onReconnect: () => hub.resyncAll(),
    onError: error => console.error('[realtime] LISTEN connection error', error),
  })

  void listener.start()

  // SSE streams never finish on their own. End them as soon as the shutdown signal arrives, so
  // the graceful shutdown does not wait for them (measured in Task 10).
  process.once('SIGTERM', () => hub.closeAll())

  nitroApp.hooks.hook('close', async () => {
    hub.closeAll()
    await listener.close()
  })
})
