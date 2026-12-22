import { requirePermissions } from '~~/layers/platform/server/lib/api/permissions'
import { PERMISSIONS } from '#shared/app.permissions'
import { useDrizzle } from '../../../../db/drizzle'
import { authed } from '../../../app.implementer'
import { deleteContact } from './delete-contact.use-case'

export const deleteContactProcedure = authed.contacts.delete.use(requirePermissions(PERMISSIONS.CONTACT_DELETE))
  .handler(async ({ input, context }) => { await deleteContact(useDrizzle(), input.uuid, context.user.uuid) })
