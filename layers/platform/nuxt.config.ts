export default defineNuxtConfig({
  modules: ['nuxt-auth-utils'],
  runtimeConfig: {
    role: 'web',
    replicaName: '',
    databaseUrl: '',
    redisUrl: '',
    /** Default cache TTL in seconds. */
    redisDefaultTtl: 7200,
    jobs: {
      schema: 'boss',
      /** Worker role: comma-separated queue names (NUXT_JOBS_QUEUES); empty = every registered handler. */
      queues: '',
      concurrency: 1,
      /** pg-boss's own pool, per process (web replicas only send). */
      poolSize: 2,
    },
    /** NUXT_ENVIRONMENT: environment name in storage keys and outbound subjects. */
    environment: 'development',
    files: {
      endpoint: '',
      bucket: '',
      region: 'us-east-1',
      accessKeyId: '',
      secretAccessKey: '',
    },
    search: {
      /** NUXT_SEARCH_URL / NUXT_SEARCH_API_KEY: Typesense. */
      url: '',
      apiKey: '',
    },
    nats: {
      /** NUXT_NATS_URL: consumer role only. */
      url: '',
    },
    auth: {
      issuer: '',
      audience: '',
      jwksUrl: '',
      testMode: false,
    },
    oauth: {
      zitadel: {
        clientId: '',
        clientSecret: '',
        domain: '',
      },
    },
  },
})
