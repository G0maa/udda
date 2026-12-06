import withNuxt from './.nuxt/eslint.config.mjs'

export default withNuxt({
  ignores: ['.output/**', '.nuxt/**', 'backups/**', 'server/db/migrations/meta/**', 'test/fixtures/**', '.remember/**'],
})
