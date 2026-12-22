import { requirePermissions } from '~~/layers/platform/server/lib/api/permissions'
import { PERMISSIONS } from '#shared/app.permissions'
import { useDrizzle } from '../../../../db/drizzle'
import { authed } from '../../../app.implementer'
import { createContact } from './create-contact.use-case'

export const createContactProcedure = authed.contacts.create.use(requirePermissions(PERMISSIONS.CONTACT_CREATE))
  .handler(({ input, context }) => createContact(useDrizzle(), input, context.user.uuid))
