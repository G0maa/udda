import { requirePermissions } from '~~/layers/platform/server/lib/api/permissions'
import { PERMISSIONS } from '#shared/app.permissions'
import { useDrizzle } from '../../../../db/drizzle'
import { authed } from '../../../app.implementer'
import { confirmUpload } from './confirm-file-upload.use-case'

export const confirmFileUploadProcedure = authed.files.confirmUpload.use(requirePermissions(PERMISSIONS.FILE_CREATE))
  .handler(async ({ input, context }) => { await confirmUpload(useDrizzle(), input.fileUuid, input.blurHash, context.user.uuid) })
