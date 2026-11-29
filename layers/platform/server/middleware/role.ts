import { hostname } from 'node:os'
import { defineEventHandler, setResponseStatus, useRuntimeConfig } from 'nuxt/server'
import { parseRole } from '../lib/role'

/** Every response names its replica (multi-process evidence). Non-web roles serve only /healthz. */
export default defineEventHandler((event) => {
  const config = useRuntimeConfig()

  event.res.headers.set('x-replica', config.replicaName === '' ? hostname() : config.replicaName)

  if (parseRole(config.role) !== 'web' && event.url.pathname !== '/healthz') {
    setResponseStatus(event, 404)
    return { errors: [{ code: 'not_found', status: '404', detail: 'This process does not serve HTTP traffic' }] }
  }
})
