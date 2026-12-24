import withNuxt from './.nuxt/eslint.config.mjs'

const browserSafeFiles = ['**/*.contract.ts', '**/*.schemas.ts', '**/*.schema.ts', '**/*.uuid.ts']
const clientSafeImports = String.raw`^(?!(zod|@orpc/contract|@udda/platform/server/lib/files/mime-type)$|#shared/|@udda/[^/]+/shared/|\.{1,2}/.*\.(contract|schemas?)$).*`

export default withNuxt({
  ignores: ['.output/**', '.nuxt/**', 'backups/**', 'server/db/migrations/meta/**', 'test/fixtures/**', '.remember/**'],
}, {
  files: browserSafeFiles,
  rules: {
    'no-restricted-imports': ['error', {
      patterns: [{
        regex: clientSafeImports,
        message: 'Contract and schema files are bundled for the browser: import only zod, @orpc/contract, #shared, a layer\'s shared/, or other contract/schema files.',
      }],
    }],
  },
}, {
  files: ['**/use-cases/**/*.ts'],
  ignores: ['**/tests/**', ...browserSafeFiles],
  rules: {
    'no-restricted-imports': ['error', {
      patterns: [{
        regex: String.raw`\.registry$`,
        message: 'A registry imports the slices, so a slice that imports it creates a cycle. Only the central lists, a layer\'s plugin and tests import a registry.',
      }],
    }],
  },
})
