import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose'
import type { Identity } from './types'

export class InvalidTokenError extends Error {
  constructor(message = 'Invalid or expired token', options?: ErrorOptions) {
    super(message, options)
    this.name = 'InvalidTokenError'
  }
}

export interface BearerVerifierOptions {
  issuer: string
  audience: string
  keys: JWTVerifyGetKey
}

export function extractBearer(header: string | undefined): string | null {
  if (header === undefined || !header.startsWith('Bearer ')) {
    return null
  }

  const token = header.slice('Bearer '.length).trim()

  return token === '' ? null : token
}

export function remoteKeys(url: string): JWTVerifyGetKey {
  return createRemoteJWKSet(new URL(url))
}

export function createBearerVerifier(options: BearerVerifierOptions): (token: string) => Promise<Identity> {
  return async (token) => {
    let payload

    try {
      ({ payload } = await jwtVerify(token, options.keys, {
        issuer: options.issuer,
        audience: options.audience,
      }))
    }
    catch (error) {
      throw new InvalidTokenError('Invalid or expired token', { cause: error })
    }

    if (typeof payload.sub !== 'string' || payload.sub === '') {
      throw new InvalidTokenError('Token has no subject')
    }

    return {
      sub: payload.sub,
      email: typeof payload.email === 'string' ? payload.email : null,
    }
  }
}
