import type { AnyContractRouter } from '@orpc/contract'
import {
  implement,
  type ImplementerInternalWithMiddlewares,
  type RouterImplementer,
  type RouterImplementerWithMiddlewares,
} from '@orpc/server'
import type { RequestEvent } from 'nuxt/server'
import { requireUser } from '../../utils/auth'
import type { AuthUser } from '../auth/types'
import { toORPCError } from './errors'

export interface BaseContext {
  event: RequestEvent
}

export interface AuthedContext extends BaseContext {
  user: AuthUser
}

export function createImplementer<TContract extends AnyContractRouter>(contract: TContract): {
  base: ImplementerInternalWithMiddlewares<TContract, BaseContext, BaseContext>
  authed: ImplementerInternalWithMiddlewares<TContract, BaseContext, AuthedContext>
} {
  // oRPC's implementer type is conditional on the contract, so it is not callable while TContract
  // is still generic. Narrow to the router variant here; callers get the fully resolved type.
  const root = implement(contract).$context<BaseContext>() as unknown as RouterImplementer<TContract, BaseContext, BaseContext>

  const base = root.use(async ({ next }) => {
    try {
      return await next()
    }
    catch (error) {
      throw toORPCError(error)
    }
  })

  const authed = (base as unknown as RouterImplementerWithMiddlewares<TContract, BaseContext, BaseContext>)
    .use(async ({ context, next }) => {
      const user = await requireUser(context.event)
      return next({ context: { user } })
    })

  return { base, authed }
}
