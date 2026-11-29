import { defineDomainEvent } from '~~/layers/platform/server/lib/events/bus'

export interface ContactEventContent { contactUuid: string }

export const contactCreated = defineDomainEvent<ContactEventContent>('contact.created', 1, 'contact')
export const contactUpdated = defineDomainEvent<ContactEventContent>('contact.updated', 1, 'contact')
export const contactDeleted = defineDomainEvent<ContactEventContent>('contact.deleted', 1, 'contact')
