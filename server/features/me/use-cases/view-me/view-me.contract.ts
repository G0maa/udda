import { oc } from '@orpc/contract'
import { MeSchema } from '../../me.schemas'

export const viewMeContract = oc
  .route({ method: 'GET', path: '/me', tags: ['auth'], summary: 'Get the authenticated user' })
  .output(MeSchema)
