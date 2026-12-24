import withNuxt from './.nuxt/eslint.config.mjs'

const browserSafeFiles = ['**/*.contract.ts', '**/*.schemas.ts', '**/*.schema.ts', '**/*.uuid.ts']
const clientSafeImports = String.raw`^(?!(zod|@orpc/contract)$|#shared/|@udda/[^/]+/shared/|\.{1,2}/.*\.(contract|schemas?)$).*`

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
}, {
  files: ['app/**/*.{ts,vue}', 'layers/*/app/**/*.{ts,vue}'],
  rules: {
    'no-restricted-imports': ['error', {
      patterns: [{
        regex: String.raw`(^|[/#])server/`,
        message: 'The browser side imports nothing from a server/ folder, types included. Use shared/app.contract.ts (ContractInputs, ContractOutputs, a form\'s schema) or a layer\'s shared/.',
      }],
    }],
  },
})
