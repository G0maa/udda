import { requirePermissions } from '~~/layers/platform/server/lib/api/permissions'
import { useDrizzle } from '../../../../db/drizzle'
import { authed } from '../../../app.implementer'
import { confirmUpload } from './confirm-file-upload.use-case'

export const confirmFileUploadProcedure = authed.files.confirmUpload.use(requirePermissions('file.create'))
  .handler(async ({ input, context }) => { await confirmUpload(useDrizzle(), input.fileUuid, input.blurHash, context.user.uuid) })
