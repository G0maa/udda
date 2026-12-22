import { oc } from '@orpc/contract'
import { ContactUpdateSchema } from '../../contact.schemas'
import { ContactUuid } from '../../contact.uuid'

export const updateContactContract = oc
  .route({ method: 'PUT', path: '/v1/contacts/{uuid}', successStatus: 204, tags: ['contact'], summary: 'Update a contact' })
  .input(ContactUpdateSchema.extend({ uuid: ContactUuid }))
