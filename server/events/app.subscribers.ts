import { registerContactSubscribers } from '../features/contacts/contact.subscribers'
import { registerExportSubscribers } from '../features/exports/exports.subscribers'

/** Registered once per process (server/plugins/events.ts). */
export function registerSubscribers(): void {
  registerContactSubscribers()
  registerExportSubscribers()
}
