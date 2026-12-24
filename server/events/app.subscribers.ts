import { registerContactSubscribers } from '../features/contacts/contacts.registry'
import { registerExportSubscribers } from '../features/exports/exports.registry'

/** Registered once per process (server/plugins/events.ts). */
export function registerSubscribers(): void {
  registerContactSubscribers()
  registerExportSubscribers()
}
