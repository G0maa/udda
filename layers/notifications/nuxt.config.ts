// Feature layer: tables, procedures, jobs, realtime topic and bell UI. The app must also extend
// @udda/platform (it is not extended here, so the platform's plugins are registered once).
export default defineNuxtConfig({
  i18n: {
    locales: [
      { code: 'en', file: 'en.json' },
      { code: 'nl', file: 'nl.json' },
    ],
  },
})
