export default defineNuxtConfig({
  modules: ['@nuxt/eslint'],
  ssr: true,
  devtools: { enabled: true },
  runtimeConfig: {
    exports: {
      /** Test hook (NUXT_EXPORTS_DELAY_BEFORE_COMMIT_MS): pause after the upload, before the commit (worker kill). */
      delayBeforeCommitMs: 0,
    },
    webhooks: {
      /** NUXT_WEBHOOKS_PARTNER_SECRET: HMAC secret shared with the partner. */
      partnerSecret: '',
    },
    inbound: {
      /** Test hook (NUXT_INBOUND_ACK_DELAY_MS): pause after the commit, before the broker ack. */
      ackDelayMs: 0,
    },
    public: {
      oidc: {
        authority: '',
        clientId: '',
      },
    },
  },
  // Outside-app fixture: a separate Nuxt app, built by scripts/prove-outside-layer.mjs.
  ignore: ['test/fixtures/**'],
  routeRules: {
    '/': { redirect: '/contacts' },
    // Bearer everywhere, client-rendered after login.
    '/spa/**': { ssr: false },
  },
  compatibilityDate: '2026-10-01',
  eslint: { config: { stylistic: true } },
  i18n: {
    locales: [
      { code: 'en', file: 'en.json' },
      { code: 'nl', file: 'nl.json' },
    ],
  },
})
