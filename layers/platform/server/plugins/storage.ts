import redisDriver from 'unstorage/drivers/redis'

/** State shared across processes lives in Redis, mounted as useStorage('redis'). */
export default defineNitroPlugin((nitroApp) => {
  const { redisUrl } = useRuntimeConfig()

  if (redisUrl === '') {
    throw new Error('Redis URL is not configured (NUXT_REDIS_URL)')
  }

  useStorage().mount('redis', redisDriver({ url: redisUrl, base: 'udda' }))

  nitroApp.hooks.hook('close', async () => {
    await useStorage().unmount('redis')
  })
})
