import { requirePermissions } from '~~/layers/platform/server/lib/api/permissions'
import { useDrizzle } from '../../../../db/drizzle'
import { authed } from '../../../app.implementer'
import { viewContactDetail } from './view-contact-detail.use-case'

export const viewContactDetailProcedure = authed.contacts.get.use(requirePermissions('contact.read'))
  .handler(({ input }) => viewContactDetail(useDrizzle(), input.uuid))
