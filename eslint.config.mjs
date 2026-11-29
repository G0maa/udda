import withNuxt from './.nuxt/eslint.config.mjs'

export default withNuxt({
  ignores: ['.output/**', '.nuxt/**', 'backups/**', 'db/drizzle/meta/**', 'test/fixtures/**', '.remember/**'],
})
