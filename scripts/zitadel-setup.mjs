#!/usr/bin/env node
// Configures the local Zitadel instance from code: the "udda" project, the web app (cookie
// variant, PKCE), the SPA app (bearer variant) and a machine user for real bearer tokens.
// Idempotent. Authenticates with the first-instance machine user's PAT (docker/zitadel/admin.pat).
// Usage: node scripts/zitadel-setup.mjs [--write]   (--write updates .env and .env.docker in place)
import { existsSync, readFileSync, writeFileSync } from 'node:fs'

const ZITADEL = process.env.ZITADEL_URL ?? 'http://zitadel.localhost:58080'
const APP_ORIGINS = ['http://localhost:3000', 'http://localhost:3100', 'http://localhost:3200', 'http://localhost:3300']
const token = readFileSync('docker/zitadel/admin.pat', 'utf8').trim()

async function api(method, path, body) {
  const response = await fetch(`${ZITADEL}${path}`, {
    method,
    headers: { 'authorization': `Bearer ${token}`, 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const text = await response.text()

  if (!response.ok) {
    throw new Error(`${method} ${path} → ${response.status}: ${text}`)
  }

  return text === '' ? {} : JSON.parse(text)
}

async function ensureProject(name) {
  const { result = [] } = await api('POST', '/management/v1/projects/_search', {
    queries: [{ nameQuery: { name, method: 'TEXT_QUERY_METHOD_EQUALS' } }],
  })

  return result[0]?.id ?? (await api('POST', '/management/v1/projects', { name })).id
}

async function ensureOidcApp(projectId, name, config) {
  const oidc = {
    responseTypes: ['OIDC_RESPONSE_TYPE_CODE'],
    grantTypes: ['OIDC_GRANT_TYPE_AUTHORIZATION_CODE', 'OIDC_GRANT_TYPE_REFRESH_TOKEN'],
    authMethodType: 'OIDC_AUTH_METHOD_TYPE_NONE',
    devMode: true,
    accessTokenType: 'OIDC_TOKEN_TYPE_JWT',
    ...config,
  }
  const { result = [] } = await api('POST', `/management/v1/projects/${projectId}/apps/_search`, {})
  const existing = result.find(app => app.name === name)

  if (existing === undefined) {
    return (await api('POST', `/management/v1/projects/${projectId}/apps/oidc`, { name, ...oidc })).clientId
  }

  try {
    await api('PUT', `/management/v1/projects/${projectId}/apps/${existing.id}/oidc_config`, oidc)
  }
  catch (error) {
    if (!/no changes/i.test(String(error))) {
      throw error
    }
  }

  return existing.oidcConfig.clientId
}

async function findUserId(userName) {
  const { result = [] } = await api('POST', '/management/v1/users/_search', {
    queries: [{ userNameQuery: { userName, method: 'TEXT_QUERY_METHOD_EQUALS' } }],
  })
  return result[0]?.id
}

async function ensureMachineUser(userName) {
  const userId = await findUserId(userName)
    ?? (await api('POST', '/management/v1/users/machine', { userName, name: userName, accessTokenType: 'ACCESS_TOKEN_TYPE_JWT' })).userId

  // Regenerated on every run: a client secret is only readable when it is created.
  return api('PUT', `/management/v1/users/${userId}/secret`, {})
}

function upsertEnv(file, values) {
  if (!existsSync(file)) {
    return false
  }

  let content = readFileSync(file, 'utf8')

  for (const [key, value] of Object.entries(values)) {
    const pattern = new RegExp(`^${key}=.*$`, 'm')
    const line = `${key}=${value}`
    content = pattern.test(content) ? content.replace(pattern, line) : `${content.trimEnd()}\n${line}\n`
  }

  writeFileSync(file, content)
  return true
}

const projectId = await ensureProject('udda')
const webClientId = await ensureOidcApp(projectId, 'udda-web', {
  appType: 'OIDC_APP_TYPE_WEB',
  redirectUris: APP_ORIGINS.map(origin => `${origin}/auth/zitadel`),
  postLogoutRedirectUris: APP_ORIGINS.map(origin => `${origin}/`),
})
const spaClientId = await ensureOidcApp(projectId, 'udda-spa', {
  appType: 'OIDC_APP_TYPE_USER_AGENT',
  redirectUris: APP_ORIGINS.map(origin => `${origin}/spa/callback`),
  postLogoutRedirectUris: APP_ORIGINS.map(origin => `${origin}/spa/contacts`),
})
const machine = await ensureMachineUser('udda-mobile-client')

const devAdminUserId = await findUserId('admin@udda.local')

if (!devAdminUserId) {
  throw new Error('Zitadel user admin@udda.local not found: Zitadel has not finished its first init, retry in a minute')
}

const values = {
  NUXT_AUTH_ISSUER: ZITADEL,
  NUXT_AUTH_AUDIENCE: projectId,
  NUXT_AUTH_JWKS_URL: `${ZITADEL}/oauth/v2/keys`,
  NUXT_OAUTH_ZITADEL_DOMAIN: ZITADEL,
  NUXT_OAUTH_ZITADEL_CLIENT_ID: webClientId,
  NUXT_OAUTH_ZITADEL_CLIENT_SECRET: '',
  NUXT_PUBLIC_OIDC_AUTHORITY: ZITADEL,
  NUXT_PUBLIC_OIDC_CLIENT_ID: spaClientId,
  UDDA_MOBILE_CLIENT_ID: machine.clientId,
  UDDA_MOBILE_CLIENT_SECRET: machine.clientSecret,
  UDDA_DEV_ADMIN_USER_ID: devAdminUserId,
}

for (const [key, value] of Object.entries(values)) {
  console.log(`${key}=${key.endsWith('SECRET') && value !== '' ? '***' : value}`)
}

if (process.argv.includes('--write')) {
  for (const file of ['.env', '.env.docker']) {
    console.log(`${file}: ${upsertEnv(file, values) ? 'updated' : 'not found, skipped'}`)
  }
}
