import { oc } from '@orpc/contract'
import { z } from 'zod'
import { ContactInputSchema, ContactUuid } from '../../contact.schemas'

export const ContactUpdateSchema = ContactInputSchema.extend({ isActive: z.boolean() })

export const updateContactContract = oc
  .route({ method: 'PUT', path: '/v1/contacts/{uuid}', successStatus: 204, tags: ['contact'], summary: 'Update a contact' })
  .input(ContactUpdateSchema.extend({ uuid: ContactUuid }))
