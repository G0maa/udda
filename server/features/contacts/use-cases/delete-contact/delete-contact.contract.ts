import { oc } from '@orpc/contract'
import { z } from 'zod'
import { ContactUuid } from '../../contact.schemas'

export const deleteContactContract = oc
  .route({ method: 'DELETE', path: '/v1/contacts/{uuid}', successStatus: 204, tags: ['contact'], summary: 'Delete a contact' })
  .input(z.object({ uuid: ContactUuid }))
