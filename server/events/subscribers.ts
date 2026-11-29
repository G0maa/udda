import { enqueue } from '~~/layers/platform/server/utils/jobs'
import { contactCreated, contactDeleted, contactUpdated } from '../features/contacts/contact.events'
import { registerContactIntegrationSubscriber } from '../features/contacts/integration/contact-integration.subscriber'
import { CONTACTS_COLLECTION } from '../features/contacts/search/contact.collection'
import { SEARCH_SYNC_DELAY_SECONDS, searchSyncJob } from '../features/contacts/search/search-sync.job'
import { registerNotifyExportSubscriber } from '../features/exports/use-cases/notify-export/notify-export.subscriber'
import { events } from './bus'

/** Registered once per process (server/plugins/events.ts). */
export function registerSubscribers(): void {
  // One (singleton) sync job, enqueued in the emitting transaction.
  for (const event of [contactCreated, contactUpdated, contactDeleted]) {
    events.on(event, async (_content, { tx }) => {
      await enqueue(searchSyncJob, { collection: CONTACTS_COLLECTION }, { db: tx, startAfter: SEARCH_SYNC_DELAY_SECONDS })
    })
  }
  registerContactIntegrationSubscriber()
  registerNotifyExportSubscriber()
}
