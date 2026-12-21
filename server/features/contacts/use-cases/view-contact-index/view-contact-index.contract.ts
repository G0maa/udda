import { oc } from '@orpc/contract'
import { z } from 'zod'
import { PageMetaSchema } from '#shared/schemas/pagination.schema'
import { ContactIndexItemSchema, ContactListQuerySchema } from '../../contact.schemas'

export const viewContactIndexContract = oc
  .route({ method: 'GET', path: '/v1/contacts', tags: ['contact'], summary: 'List contacts' })
  .input(ContactListQuerySchema)
  .output(z.object({ items: z.array(ContactIndexItemSchema), meta: PageMetaSchema }))
