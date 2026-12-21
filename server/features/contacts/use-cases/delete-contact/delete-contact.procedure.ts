import { requirePermissions } from '~~/layers/platform/server/lib/api/permissions'
import { useDrizzle } from '../../../../db/drizzle'
import { authed } from '../../../app.implementer'
import { deleteContact } from './delete-contact.use-case'

export const deleteContactProcedure = authed.contacts.delete.use(requirePermissions('contact.delete'))
  .handler(async ({ input, context }) => { await deleteContact(useDrizzle(), input.uuid, context.user.uuid) })
