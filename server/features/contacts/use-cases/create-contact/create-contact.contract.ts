import { oc } from '@orpc/contract'
import { z } from 'zod'
import { ContactCreateSchema } from '../../contact.schemas'
import { ContactUuid } from '../../contact.uuid'

export const createContactContract = oc
  .route({ method: 'POST', path: '/v1/contacts', successStatus: 201, tags: ['contact'], summary: 'Create a contact' })
  .input(ContactCreateSchema)
  .output(z.object({ uuid: ContactUuid }))
