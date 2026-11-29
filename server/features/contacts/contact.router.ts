import { requirePermissions } from '~~/layers/platform/server/lib/api/permissions'
import { useDrizzle } from '../../db/drizzle'
import { requestContactExport } from '../exports/use-cases/request-contact-export/request-contact-export.use-case'
import { authed } from '../implementer'
import { createContact } from './use-cases/create-contact/create-contact.use-case'
import { deleteContact } from './use-cases/delete-contact/delete-contact.use-case'
import { updateContact } from './use-cases/update-contact/update-contact.use-case'
import { viewContactDetail } from './use-cases/view-contact-detail/view-contact-detail.use-case'
import { viewContactIndex } from './use-cases/view-contact-index/view-contact-index.use-case'

export const contactRouter = {
  list: authed.contacts.list.use(requirePermissions('contact.read'))
    .handler(({ input }) => viewContactIndex(input)),
  create: authed.contacts.create.use(requirePermissions('contact.create'))
    .handler(({ input, context }) => createContact(useDrizzle(), input, context.user.uuid)),
  get: authed.contacts.get.use(requirePermissions('contact.read'))
    .handler(({ input }) => viewContactDetail(useDrizzle(), input.uuid)),
  update: authed.contacts.update.use(requirePermissions('contact.update'))
    .handler(async ({ input: { uuid, ...input }, context }) => { await updateContact(useDrizzle(), uuid, input, context.user.uuid) }),
  delete: authed.contacts.delete.use(requirePermissions('contact.delete'))
    .handler(async ({ input, context }) => { await deleteContact(useDrizzle(), input.uuid, context.user.uuid) }),
  export: authed.contacts.export.use(requirePermissions('contact.export'))
    .handler(({ context }) => requestContactExport(useDrizzle(), context.user.uuid)),
}
