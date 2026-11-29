import { requirePermissions } from '~~/layers/platform/server/lib/api/permissions'
import { useDrizzle } from '../../db/drizzle'
import { authed } from '../implementer'
import { confirmUpload } from './use-cases/confirm-file-upload/confirm-file-upload.use-case'
import { createFile } from './use-cases/create-file/create-file.use-case'
import { downloadFile } from './use-cases/download-file/download-file.use-case'

export const fileRouter = {
  create: authed.files.create.use(requirePermissions('file.create'))
    .handler(({ input, context }) => createFile(useDrizzle(), input, context.user.uuid)),
  confirmUpload: authed.files.confirmUpload.use(requirePermissions('file.create'))
    .handler(async ({ input, context }) => { await confirmUpload(useDrizzle(), input.fileUuid, input.blurHash, context.user.uuid) }),
  download: authed.files.download.use(requirePermissions('file.read'))
    .handler(({ input }) => downloadFile(useDrizzle(), input.fileUuid)),
}
