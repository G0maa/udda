// Explicit, because Nuxt's generated tsconfig excludes node_modules: when the platform is installed as
// a package, its `shared/types` and `server/types` declarations are only seen when a checked file references them.
/* eslint-disable @typescript-eslint/triple-slash-reference -- see above */
/// <reference path="../../shared/types/auth.d.ts" />
/// <reference path="../types/request-context.d.ts" />
/* eslint-enable @typescript-eslint/triple-slash-reference */
import { getRequestHeader, getRequestURL, type RequestEvent } from 'nuxt/server'
import { createBearerVerifier, extractBearer, InvalidTokenError, remoteKeys } from '../lib/auth/bearer'
import { assertSameOriginForCookieMutation } from '../lib/auth/origin'
import { useUserResolver } from '../lib/auth/resolver'
import type { AuthUser, Identity } from '../lib/auth/types'
import { UnauthenticatedError } from '../lib/errors'

let verifier: ((token: string) => Promise<Identity>) | undefined

function useBearerVerifier(): (token: string) => Promise<Identity> {
  if (verifier === undefined) {
    const { auth } = useRuntimeConfig()
    verifier = createBearerVerifier({ issuer: auth.issuer, audience: auth.audience, keys: remoteKeys(auth.jwksUrl) })
  }

  return verifier
}

export async function getIdentity(event: RequestEvent): Promise<{ identity: Identity, via: 'bearer' | 'cookie' } | null> {
  const token = extractBearer(getRequestHeader(event, 'authorization'))

  if (token !== null) {
    try {
      return { identity: await useBearerVerifier()(token), via: 'bearer' }
    }
    catch (error) {
      if (error instanceof InvalidTokenError) {
        throw new UnauthenticatedError(error.message)
      }
      throw error
    }
  }

  const session = await getUserSession(event)

  if (session.user !== undefined) {
    return { identity: { sub: session.user.sub, email: session.user.email }, via: 'cookie' }
  }

  return null
}

export async function requireUser(event: RequestEvent): Promise<AuthUser> {
  if (event.context.authUser !== undefined) {
    return event.context.authUser
  }

  const found = await getIdentity(event)

  if (found === null) {
    throw new UnauthenticatedError()
  }

  if (found.via === 'cookie') {
    assertSameOriginForCookieMutation({
      method: event.req.method,
      origin: getRequestHeader(event, 'origin'),
      requestOrigin: getRequestURL(event).origin,
    })
  }

  const user = await useUserResolver()(found.identity)
  event.context.authUser = user

  return user
}
