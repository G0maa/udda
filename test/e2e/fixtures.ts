import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { fetch } from '@nuxt/test-utils/e2e'
import { exportJWK, generateKeyPair, SignJWT } from 'jose'
import { prepareJobInfrastructure } from '../support/jobs'

const TEST_ISSUER = 'http://test-issuer.local'
const TEST_AUDIENCE = 'udda-test-audience'
export const WEBHOOK_SECRET = 'e2e-partner-secret'

/**
 * Starts a local JWKS server and sets the env vars the Nuxt test server inherits.
 * Must run before `setup()` from @nuxt/test-utils.
 */
export async function configureTestEnv() {
  await prepareJobInfrastructure()
  const { publicKey, privateKey } = await generateKeyPair('RS256')
  const jwk = { ...(await exportJWK(publicKey)), kid: 'test-key', alg: 'RS256', use: 'sig' }

  const server = createServer((_request, response) => {
    response.setHeader('content-type', 'application/json')
    response.end(JSON.stringify({ keys: [jwk] }))
  })
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address() as AddressInfo

  Object.assign(process.env, {
    NUXT_AUTH_TEST_MODE: 'true',
    NUXT_AUTH_ISSUER: TEST_ISSUER,
    NUXT_AUTH_AUDIENCE: TEST_AUDIENCE,
    NUXT_AUTH_JWKS_URL: `http://127.0.0.1:${port}/keys`,
    NUXT_DATABASE_URL: process.env.DATABASE_URL ?? 'postgres://postgres:password@localhost:55432/udda',
    NUXT_APP_SECRET: 'test-app-secret-with-at-least-32-characters',
    NUXT_REDIS_URL: process.env.NUXT_REDIS_URL ?? 'redis://localhost:56379',
    NUXT_FILES_ENDPOINT: process.env.NUXT_FILES_ENDPOINT ?? 'http://minio.localhost:59000',
    NUXT_FILES_BUCKET: 'udda',
    NUXT_FILES_ACCESS_KEY_ID: 'udda',
    NUXT_FILES_SECRET_ACCESS_KEY: 'udda-password',
    NUXT_WEBHOOKS_PARTNER_SECRET: WEBHOOK_SECRET,
    NUXT_NATS_URL: process.env.NUXT_NATS_URL ?? 'nats://localhost:54222',
    NUXT_SEARCH_URL: process.env.NUXT_SEARCH_URL ?? 'http://localhost:58108',
    NUXT_SEARCH_API_KEY: 'udda-typesense-key',
  })

  return {
    sign: (claims: { sub: string, email?: string }) =>
      new SignJWT(claims.email === undefined ? {} : { email: claims.email })
        .setProtectedHeader({ alg: 'RS256', kid: 'test-key' })
        .setSubject(claims.sub)
        .setIssuer(TEST_ISSUER)
        .setAudience(TEST_AUDIENCE)
        .setIssuedAt()
        .setExpirationTime('5m')
        .sign(privateKey),
    close: () => new Promise<void>(resolve => server.close(() => resolve())),
  }
}

/** Logs in through the test-only route and returns the Cookie header value. */
export async function loginWithCookie(sub: string, email: string): Promise<string> {
  const response = await fetch('/auth/test-login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ sub, email }),
  })

  if (response.status !== 204) {
    throw new Error(`test-login failed with ${response.status}`)
  }

  return response.headers.getSetCookie().map(cookie => cookie.split(';')[0]).join('; ')
}
