import { oc } from '@orpc/contract'
import { z } from 'zod'
import { ContactDetailSchema } from '../../contact.schemas'

export const viewContactDetailContract = oc
  .route({ method: 'GET', path: '/v1/contacts/{uuid}', tags: ['contact'], summary: 'View contact detail' })
  .input(z.object({ uuid: z.uuid() }))
  .output(ContactDetailSchema)
