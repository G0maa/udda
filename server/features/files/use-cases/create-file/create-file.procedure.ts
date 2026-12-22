import { requirePermissions } from '~~/layers/platform/server/lib/api/permissions'
import { PERMISSIONS } from '#shared/app.permissions'
import { useDrizzle } from '../../../../db/drizzle'
import { authed } from '../../../app.implementer'
import { createFile } from './create-file.use-case'

export const createFileProcedure = authed.files.create.use(requirePermissions(PERMISSIONS.FILE_CREATE))
  .handler(({ input, context }) => createFile(useDrizzle(), input, context.user.uuid))
