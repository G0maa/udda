import { useDrizzle } from '../../../../db/drizzle'
import { authed } from '../../../app.implementer'
import { viewExport } from './view-export.use-case'

export const viewExportProcedure = authed.exports.get
  .handler(({ input, context }) => viewExport(useDrizzle(), { uuid: input.uuid, userUuid: context.user.uuid }))
