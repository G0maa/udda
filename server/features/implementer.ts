import { contract } from '#shared/contract'
import { createImplementer } from '~~/layers/platform/server/lib/api/implement'

export const { base, authed } = createImplementer(contract)
