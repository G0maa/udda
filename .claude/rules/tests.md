---
paths:
  - '**/*.test.ts'
  - 'test/**/*'
  - 'vitest.config.ts'
  - 'playwright.fullstack.config.ts'
---

# Tests

Tests are written first and run against real services. The file name picks the suite
(`vitest.config.ts` projects):

| File | Suite | Runs against |
|---|---|---|
| `*.test.ts` next to the code | `pnpm test:unit` | nothing: pure functions, mappers, params |
| `*.integration.test.ts` next to the code, `test/integration/*.test.ts` | `pnpm test:integration` | real Postgres, Redis, MinIO, NATS, Typesense from compose; files run **serially** |
| `test/e2e/*.test.ts` | `pnpm test:e2e` | the server from `.output`, built once by `test/e2e/build-once.ts` (`E2E_SKIP_BUILD=1` reuses it, as CI does), plus worker and consumer processes (`test/e2e/role-process.ts`) |
| `test/fullstack/*.spec.ts` | `pnpm test:fullstack` | Playwright against the compose app profile: 2 replicas behind a proxy, worker, consumer |

## Never mock the app's own services

```ts
// WRONG — the test proves the mock
vi.mock('../contact.repository', () => ({ insertContact: vi.fn().mockResolvedValue('uuid') }))

// RIGHT — server/features/contacts/contact.repository.integration.test.ts uses a real pool
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL ?? 'postgres://postgres:password@localhost:55432/udda' })
```

Why: the bugs this stack had (55P04, the search sync race, SSR 403s) were all in the seams a mock
replaces. Stub only what you don't run: a third party without a local container.

## Red first

Write the test, run it, watch it fail for the reason you expect, then write the code. A bug fix
starts with a test that reproduces it (`contact.sync.integration.test.ts` reproduces the sync race
with an uncommitted writer transaction).

## Clean up what the test created

Integration and e2e tests share the dev database. Track created ids and delete them in
`afterAll` (`created.push(uuid)`), use random names (`Race${randomUUID().slice(0, 8)}`) and own
Typesense collections (`test_contacts_<random>`). Shared helpers live in `test/support/`.

## Multi-process behaviour belongs in the full-stack suite

Replica switches, a worker killed mid-job, webhook → job → realtime, consumer redelivery and the
reindex CronJob are proven in `test/fullstack/`. It needs the app profile up with
`EXPORTS_DELAY_BEFORE_COMMIT_MS=8000 INBOUND_ACK_DELAY_MS=6000`; stop those services again before
`pnpm test:e2e`, which shares the queues and the JetStream consumer.

## Test users

e2e signs in with test JWTs and cookies from `test/e2e/fixtures.ts` (`loginWithCookie('test-admin', …)`,
`test-viewer` has only `contact.read`). Use the viewer to prove permission gates.
