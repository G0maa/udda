import { fileURLToPath } from 'node:url'

const here = (path: string): string => fileURLToPath(new URL(path, import.meta.url))

// UI layer: Nuxt UI with its default theme, i18n, shared layout and helpers.
export default defineNuxtConfig({
  modules: ['@nuxt/ui', '@nuxtjs/i18n', '@pinia/nuxt', '@pinia/colada-nuxt'],
  css: [here('./app/assets/css/main.css')],
  i18n: {
    strategy: 'no_prefix',
    defaultLocale: 'en',
    locales: [
      { code: 'en', language: 'en-US', name: 'English', file: 'en.json' },
      { code: 'nl', language: 'nl-BE', name: 'Nederlands', file: 'nl.json' },
    ],
    detectBrowserLanguage: { useCookie: true, cookieKey: 'locale', fallbackLocale: 'en' },
  },
})
