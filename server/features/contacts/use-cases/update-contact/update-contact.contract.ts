import { oc } from '@orpc/contract'
import { z } from 'zod'
import { ContactInputSchema } from '../../contact.schemas'
import { ContactUuid } from '../../contact.uuid'

export const ContactUpdateSchema = ContactInputSchema.extend({ isActive: z.boolean() })
export type ContactUpdateInput = z.input<typeof ContactUpdateSchema>

export const updateContactContract = oc
  .route({ method: 'PUT', path: '/v1/contacts/{uuid}', successStatus: 204, tags: ['contact'], summary: 'Update a contact' })
  .input(ContactUpdateSchema.extend({ uuid: ContactUuid }))
