import { hostname } from 'node:os'
import { defineEventHandler, useRuntimeConfig } from 'nuxt/server'
import { parseRole } from '../lib/role'

export default defineEventHandler(() => {
  const config = useRuntimeConfig()

  return {
    status: 'ok',
    role: parseRole(config.role),
    replica: config.replicaName === '' ? hostname() : config.replicaName,
  }
})
