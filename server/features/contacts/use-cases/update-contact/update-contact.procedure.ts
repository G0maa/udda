import { requirePermissions } from '~~/layers/platform/server/lib/api/permissions'
import { PERMISSIONS } from '#shared/app.permissions'
import { useDrizzle } from '../../../../db/drizzle'
import { authed } from '../../../app.implementer'
import { updateContact } from './update-contact.use-case'

export const updateContactProcedure = authed.contacts.update.use(requirePermissions(PERMISSIONS.CONTACT_UPDATE))
  .handler(async ({ input: { uuid, ...input }, context }) => { await updateContact(useDrizzle(), uuid, input, context.user.uuid) })
