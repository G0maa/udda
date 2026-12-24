import { oc } from '@orpc/contract'
import { z } from 'zod'
import { AddressSchema } from '#shared/schemas/address.schema'
import { PageMetaSchema, PaginationQuerySchema } from '#shared/schemas/pagination.schema'
import { ContactUuid } from '../../contact.schemas'

/** Index item, read from Typesense. */
export const ContactIndexItemSchema = z.object({
  uuid: ContactUuid,
  isActive: z.boolean(),
  name: z.string(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  address: AddressSchema.nullable(),
})
export type ContactIndexItemDto = z.infer<typeof ContactIndexItemSchema>

export const ContactListQuerySchema = PaginationQuerySchema.extend({
  search: z.string().trim().min(1).optional(),
  filter: z.object({ isActive: z.enum(['true', 'false']).optional() }).optional(),
  sort: z.array(z.object({ key: z.enum(['name']), order: z.enum(['asc', 'desc']) })).min(1).optional(),
})
export type ContactListQuery = z.output<typeof ContactListQuerySchema>

export const viewContactIndexContract = oc
  .route({ method: 'GET', path: '/v1/contacts', tags: ['contact'], summary: 'List contacts' })
  .input(ContactListQuerySchema)
  .output(z.object({ items: z.array(ContactIndexItemSchema), meta: PageMetaSchema }))
