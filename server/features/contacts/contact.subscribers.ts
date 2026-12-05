import { registerPublishContactEventsSubscriber } from './use-cases/publish-contact-events/publish-contact-events.subscriber'
import { registerSyncContactSearchSubscriber } from './use-cases/sync-contact-search/sync-contact-search.subscriber'

export function registerContactSubscribers(): void {
  registerSyncContactSearchSubscriber()
  registerPublishContactEventsSubscriber()
}
