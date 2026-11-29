import { os } from '@orpc/server'
import { hasAnyPermission } from '../../../shared/utils/permissions'
import { ForbiddenError } from '../errors'
import type { AuthedContext } from './implement'

export function requirePermissions(...required: string[]) {
  return os.$context<AuthedContext>().middleware(async ({ context, next }) => {
    if (!hasAnyPermission(context.user.permissions, required)) {
      throw new ForbiddenError(`Missing permission: ${required.join(' or ')}`)
    }

    return next()
  })
}
