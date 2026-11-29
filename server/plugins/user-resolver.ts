import { defineUserResolver } from '~~/layers/platform/server/lib/auth/resolver'
import { createAuthCaches } from '../features/users/auth-caches'
import { createUserResolver } from '../features/users/user-resolver'

export default defineNitroPlugin(() => {
  const pool = usePg()
  const caches = createAuthCaches(pool, useStorage('redis'), Number(useRuntimeConfig().redisDefaultTtl))

  defineUserResolver(createUserResolver(pool, caches))
})
