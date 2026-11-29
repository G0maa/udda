import { useDrizzle } from '../../db/drizzle'
import { authed } from '../implementer'
import { viewExport } from './use-cases/view-export/view-export.use-case'

export const exportRouter = {
  get: authed.exports.get.handler(({ input, context }) => viewExport(useDrizzle(), { uuid: input.uuid, userUuid: context.user.uuid })),
}
