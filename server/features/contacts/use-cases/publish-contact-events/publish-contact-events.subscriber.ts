import { randomUUID } from 'node:crypto'
import { toCloudEvent } from '~~/layers/platform/server/lib/outbound/cloud-event'
import { outboundPublishJob } from '~~/layers/platform/server/lib/outbound/outbound-publish.job'
import { enqueue } from '~~/layers/platform/server/utils/jobs'
import { events } from '../../../../events/app.bus'
import { contactCreated, contactDeleted, contactUpdated } from '../../contact.events'
import type { ContactUuid } from '../../contact.schemas'

export const OUTBOUND_SOURCE = 'udda'

/** Subjects `udda.{env}.contact.{uuid}.{action}`. */
export const contactSubject = (env: string, contactUuid: ContactUuid, action: 'created' | 'updated' | 'deleted'): string =>
  `udda.${env}.contact.${contactUuid}.${action}`

/** Publishes contact created/updated/deleted through an outbox job in the emitting transaction. */
export function registerPublishContactEventsSubscriber(): void {
  for (const [event, action] of [[contactCreated, 'created'], [contactUpdated, 'updated'], [contactDeleted, 'deleted']] as const) {
    events.on(event, async ({ contactUuid }, { tx }) => {
      await enqueue(outboundPublishJob, {
        subject: contactSubject(useRuntimeConfig().environment, contactUuid, action),
        event: toCloudEvent({
          id: randomUUID(),
          type: event.type,
          source: OUTBOUND_SOURCE,
          subject: `contact/${contactUuid}`,
          data: { uuid: contactUuid },
          time: new Date().toISOString(),
        }),
      }, { db: tx })
    })
  }
}
