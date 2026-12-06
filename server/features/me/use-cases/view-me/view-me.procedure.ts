import { authed } from '../../../implementer'
import { viewMe } from './view-me.use-case'

export const viewMeProcedure = authed.me.get.handler(({ context }) => viewMe(context.user))
