import { defineConfig, devices } from '@playwright/test'

// Full-stack suite: the compose stack (web1 + web2 behind Caddy, worker, consumer) must already run.
export default defineConfig({
  testDir: 'test/fullstack',
  testMatch: /.*\.spec\.ts/,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list'], ['json', { outputFile: 'test-results/fullstack.json' }]],
  use: {
    baseURL: process.env.APP_URL ?? 'http://localhost:3300',
    locale: 'en-US',
    trace: 'retain-on-failure',
    ...devices['Desktop Chrome'],
    // NixOS: Playwright's downloaded Chromium cannot load its shared libraries; use a Nix-built one instead
    // (`CHROMIUM_PATH=$(nix build --no-link --print-out-paths nixpkgs#chromium)/bin/chromium`).
    launchOptions: { executablePath: process.env.CHROMIUM_PATH || undefined },
  },
})
