import { defineDomainEvent } from '~~/layers/platform/server/lib/events/bus'
import type { ContactUuid } from './contact.schemas'

export interface ContactEventContent { contactUuid: ContactUuid }

export const contactCreated = defineDomainEvent<ContactEventContent>('contact.created', 1, 'contact')
export const contactUpdated = defineDomainEvent<ContactEventContent>('contact.updated', 1, 'contact')
export const contactDeleted = defineDomainEvent<ContactEventContent>('contact.deleted', 1, 'contact')
