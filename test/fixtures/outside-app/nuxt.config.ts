// An app outside this repo that only extends the platform layer, as any other app would extend
// a shared package. The proof script installs @udda/platform as link: or file:.
export default defineNuxtConfig({
  extends: ['@udda/platform'],
  compatibilityDate: '2026-10-01',
  ssr: true,
})
