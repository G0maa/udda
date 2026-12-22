import { enqueue } from '~~/layers/platform/server/utils/jobs'
import { events } from '../../../../events/app.bus'
import { SEARCH_SYNC_DELAY_SECONDS, searchSyncJob } from '../../../search/search.jobs'
import { contactCreated, contactDeleted, contactUpdated } from '../../contact.events'
import { CONTACTS_COLLECTION } from '../../search/contact.collection'

export function registerSyncContactSearchSubscriber(): void {
  // One (singleton) sync job, enqueued in the emitting transaction.
  for (const event of [contactCreated, contactUpdated, contactDeleted]) {
    events.on(event, async (_content, { tx }) => {
      await enqueue(searchSyncJob, { collection: CONTACTS_COLLECTION }, { db: tx, startAfter: SEARCH_SYNC_DELAY_SECONDS })
    })
  }
}
