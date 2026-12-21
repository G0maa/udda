import { realtimeTopics } from '#shared/realtime/topics'
import { integrationEvent } from '~~/layers/platform/server/lib/events/integration-event'
import { publish } from '~~/layers/platform/server/lib/realtime/publish'
import { events } from '../../../../events/app.bus'
import { exportFailed, exportSucceeded } from '../../export.events'

/**
 * Tells the browser through Postgres NOTIFY → SSE.
 * Runs inside the emitting transaction: the ping is sent only if the export commits.
 */
export function registerNotifyExportSubscriber(): void {
  events.on(exportSucceeded, async (content, { tx }) => {
    await publish(tx, realtimeTopics.exportFinished(content.requestedByUserUuid), integrationEvent(exportSucceeded.type, exportSucceeded.version, { exportUuid: content.exportUuid, status: 'succeeded' }))
  })
  events.on(exportFailed, async (content, { tx }) => {
    await publish(tx, realtimeTopics.exportFinished(content.requestedByUserUuid), integrationEvent(exportFailed.type, exportFailed.version, { exportUuid: content.exportUuid, status: 'failed' }))
  })
}
