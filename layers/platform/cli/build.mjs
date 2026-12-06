#!/usr/bin/env node
// Bundles a CLI entry into one ESM file next to Nitro's output, separately from the server.
// Everything is inlined: the runtime image only has `.output`.
// Usage: node layers/platform/cli/build.mjs <entry.ts> <outfile.mjs>
import { build } from 'esbuild'

const [entry = 'server/cli.ts', outfile = '.output/cli.mjs'] = process.argv.slice(2)

await build({
  entryPoints: [entry],
  outfile,
  bundle: true,
  platform: 'node',
  target: 'node24',
  format: 'esm',
  sourcemap: true,
  // CommonJS dependencies (pg) call require(); give the ESM bundle one.
  banner: { js: 'import { createRequire } from \'node:module\'; const require = createRequire(import.meta.url);' },
  // Optional native driver that pg tries to load.
  external: ['pg-native'],
  logLevel: 'info',
})
