import withNuxt from './.nuxt/eslint.config.mjs'

const clientSafeImports = String.raw`^(?!(zod|@orpc/contract|@udda/platform/server/lib/files/mime-type)$|#shared/|@udda/[^/]+/shared/|\.{1,2}/.*\.(contract|schemas?|uuid)$).*`

export default withNuxt({
  ignores: ['.output/**', '.nuxt/**', 'backups/**', 'server/db/migrations/meta/**', 'test/fixtures/**', '.remember/**'],
}, {
  files: ['**/*.contract.ts', '**/*.schemas.ts', '**/*.schema.ts', '**/*.uuid.ts'],
  rules: {
    'no-restricted-imports': ['error', {
      patterns: [{
        regex: clientSafeImports,
        message: 'Contract and schema files are bundled for the browser: import only zod, @orpc/contract, #shared, a layer\'s shared/, or other contract/schema/uuid files.',
      }],
    }],
  },
})
