import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose'
import { beforeAll, describe, expect, it } from 'vitest'
import { createBearerVerifier, extractBearer, InvalidTokenError } from '../bearer'

const ISSUER = 'http://issuer.test'
const AUDIENCE = 'audience-test'

let privateKey: CryptoKey
let verify: (token: string) => Promise<{ sub: string, email: string | null }>

beforeAll(async () => {
  const pair = await generateKeyPair('RS256')
  privateKey = pair.privateKey
  const jwk = { ...(await exportJWK(pair.publicKey)), kid: 'k1', alg: 'RS256' }
  verify = createBearerVerifier({ issuer: ISSUER, audience: AUDIENCE, keys: createLocalJWKSet({ keys: [jwk] }) })
})

function sign(overrides: { iss?: string, aud?: string, exp?: string, sub?: string | null, email?: string } = {}) {
  const jwt = new SignJWT(overrides.email === undefined ? {} : { email: overrides.email })
    .setProtectedHeader({ alg: 'RS256', kid: 'k1' })
    .setIssuer(overrides.iss ?? ISSUER)
    .setAudience(overrides.aud ?? AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(overrides.exp ?? '5m')

  if (overrides.sub !== null) {
    jwt.setSubject(overrides.sub ?? 'user-1')
  }

  return jwt.sign(privateKey)
}

describe('extractBearer', () => {
  it('returns the token from a Bearer header', () => {
    expect(extractBearer('Bearer abc.def')).toBe('abc.def')
  })

  it('returns null for missing or non-Bearer headers', () => {
    expect(extractBearer(undefined)).toBeNull()
    expect(extractBearer('Basic xyz')).toBeNull()
    expect(extractBearer('Bearer ')).toBeNull()
  })
})

describe('createBearerVerifier', () => {
  it('returns the identity for a valid token', async () => {
    await expect(verify(await sign({ email: 'a@b.c' }))).resolves.toEqual({ sub: 'user-1', email: 'a@b.c' })
  })

  it('returns a null email when the claim is absent', async () => {
    await expect(verify(await sign())).resolves.toEqual({ sub: 'user-1', email: null })
  })

  it('rejects a wrong issuer', async () => {
    await expect(verify(await sign({ iss: 'http://evil.test' }))).rejects.toBeInstanceOf(InvalidTokenError)
  })

  it('rejects a wrong audience', async () => {
    await expect(verify(await sign({ aud: 'other' }))).rejects.toBeInstanceOf(InvalidTokenError)
  })

  it('rejects an expired token', async () => {
    await expect(verify(await sign({ exp: '1s ago' }))).rejects.toBeInstanceOf(InvalidTokenError)
  })

  it('rejects a token without sub', async () => {
    await expect(verify(await sign({ sub: null }))).rejects.toBeInstanceOf(InvalidTokenError)
  })

  it('rejects garbage', async () => {
    await expect(verify('not-a-jwt')).rejects.toBeInstanceOf(InvalidTokenError)
  })
})
