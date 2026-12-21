import { requirePermissions } from '~~/layers/platform/server/lib/api/permissions'
import { useDrizzle } from '../../../../db/drizzle'
import { authed } from '../../../app.implementer'
import { requestContactExport } from './request-contact-export.use-case'

export const requestContactExportProcedure = authed.contacts.export.use(requirePermissions('contact.export'))
  .handler(({ context }) => requestContactExport(useDrizzle(), context.user.uuid))
