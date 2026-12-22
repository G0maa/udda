import { requirePermissions } from '~~/layers/platform/server/lib/api/permissions'
import { PERMISSIONS } from '#shared/app.permissions'
import { useDrizzle } from '../../../../db/drizzle'
import { authed } from '../../../app.implementer'
import { requestContactExport } from './request-contact-export.use-case'

export const requestContactExportProcedure = authed.contacts.export.use(requirePermissions(PERMISSIONS.CONTACT_EXPORT))
  .handler(({ context }) => requestContactExport(useDrizzle(), context.user.uuid))
