import { requirePermissions } from '~~/layers/platform/server/lib/api/permissions'
import { useDrizzle } from '../../../../db/drizzle'
import { authed } from '../../../app.implementer'
import { createContact } from './create-contact.use-case'

export const createContactProcedure = authed.contacts.create.use(requirePermissions('contact.create'))
  .handler(({ input, context }) => createContact(useDrizzle(), input, context.user.uuid))
