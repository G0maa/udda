import { requirePermissions } from '~~/layers/platform/server/lib/api/permissions'
import { PERMISSIONS } from '#shared/app.permissions'
import { useDrizzle } from '../../../../db/drizzle'
import { authed } from '../../../app.implementer'
import { downloadFile } from './download-file.use-case'

export const downloadFileProcedure = authed.files.download.use(requirePermissions(PERMISSIONS.FILE_READ))
  .handler(({ input }) => downloadFile(useDrizzle(), input.fileUuid))
