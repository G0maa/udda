import { requirePermissions } from '~~/layers/platform/server/lib/api/permissions'
import { PERMISSIONS } from '#shared/app.permissions'
import { useDrizzle } from '../../../../db/drizzle'
import { authed } from '../../../app.implementer'
import { viewContactDetail } from './view-contact-detail.use-case'

export const viewContactDetailProcedure = authed.contacts.get.use(requirePermissions(PERMISSIONS.CONTACT_READ))
  .handler(({ input }) => viewContactDetail(useDrizzle(), input.uuid))
