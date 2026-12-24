import { defineDomainEvent } from '~~/layers/platform/server/lib/events/bus'
import type { ContactUuid } from './contact.schemas'

export interface ContactEventContent { contactUuid: ContactUuid }

const subject = { type: 'contact', id: (content: ContactEventContent) => content.contactUuid }

export const contactCreated = defineDomainEvent<ContactEventContent>('contact.created', 1, subject)
export const contactUpdated = defineDomainEvent<ContactEventContent>('contact.updated', 1, subject)
export const contactDeleted = defineDomainEvent<ContactEventContent>('contact.deleted', 1, subject)
