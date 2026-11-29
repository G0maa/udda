import { ForbiddenError } from '../errors'

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

export function assertSameOriginForCookieMutation(input: {
  method: string
  origin: string | undefined
  requestOrigin: string
}): void {
  if (SAFE_METHODS.has(input.method.toUpperCase())) {
    return
  }

  if (input.origin === undefined || input.origin !== input.requestOrigin) {
    throw new ForbiddenError('Cross-origin request rejected')
  }
}
