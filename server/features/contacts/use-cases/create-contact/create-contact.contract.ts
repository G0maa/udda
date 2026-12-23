import { oc } from '@orpc/contract'
import { z } from 'zod'
import { ContactInputSchema } from '../../contact.schemas'
import { ContactUuid } from '../../contact.uuid'

export type ContactCreateInput = z.input<typeof ContactInputSchema>

export const createContactContract = oc
  .route({ method: 'POST', path: '/v1/contacts', successStatus: 201, tags: ['contact'], summary: 'Create a contact' })
  .input(ContactInputSchema)
  .output(z.object({ uuid: ContactUuid }))
