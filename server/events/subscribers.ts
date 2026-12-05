import { registerContactSubscribers } from '../features/contacts/contact.subscribers'
import { registerNotifyExportSubscriber } from '../features/exports/use-cases/notify-export/notify-export.subscriber'

/** Registered once per process (server/plugins/events.ts). */
export function registerSubscribers(): void {
  registerContactSubscribers()
  registerNotifyExportSubscriber()
}
