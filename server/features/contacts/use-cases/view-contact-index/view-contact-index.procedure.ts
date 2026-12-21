import { requirePermissions } from '~~/layers/platform/server/lib/api/permissions'
import { authed } from '../../../app.implementer'
import { viewContactIndex } from './view-contact-index.use-case'

export const viewContactIndexProcedure = authed.contacts.list.use(requirePermissions('contact.read'))
  .handler(({ input }) => viewContactIndex(input))
