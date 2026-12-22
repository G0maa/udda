import { requirePermissions } from '~~/layers/platform/server/lib/api/permissions'
import { PERMISSIONS } from '#shared/app.permissions'
import { authed } from '../../../app.implementer'
import { viewContactIndex } from './view-contact-index.use-case'

export const viewContactIndexProcedure = authed.contacts.list.use(requirePermissions(PERMISSIONS.CONTACT_READ))
  .handler(({ input }) => viewContactIndex(input))
