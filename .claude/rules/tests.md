---
paths:
  - '**/*.test.ts'
  - 'test/**/*'
  - 'vitest.config.ts'
  - 'playwright.fullstack.config.ts'
---

# Tests

Tests are written first and run against real services. A test sits in a `tests/` folder beside the
code it covers. A test of one use case goes in that slice; `<feature>/tests/` is only for code that
slices share (repositories, schemas) and for e2e setup helpers. The suffix names the suite
(`vitest.config.ts` projects); a file without one runs nowhere. `test/harness/harness.unit.test.ts`
rejects a missing suffix and a test named after a slice outside that slice:

| File | Where | Suite | Runs against |
|---|---|---|---|
| `*.unit.test.ts` | `tests/` beside the code; `test/harness/` | `pnpm test:unit` | nothing: pure functions, mappers, params |
| `*.integration.test.ts` | `tests/` beside the code; `test/integration/` for repo-wide checks | `pnpm test:integration` | real Postgres, Redis, S3 (SeaweedFS), NATS, Typesense from compose; files run **serially** |
| `*.e2e.test.ts` | `use-cases/<slice>/tests/` for one slice; `test/e2e/` for flows across features and generic API checks | `pnpm test:e2e` | the server from `.output`, built once by `test/e2e/build-once.ts` (`E2E_SKIP_BUILD=1` reuses it, as CI does), plus worker and consumer processes (`test/e2e/role-process.ts`) |
| `*.spec.ts` | `test/fullstack/` only | `pnpm test:fullstack` | Playwright against the compose app profile: 2 replicas behind a proxy, worker, consumer |

```bash
# WRONG — one e2e file per feature: a slice's tests live in two places
server/features/contacts/tests/contacts.e2e.test.ts

# RIGHT — the slice owns its e2e test; other endpoints are setup, from `<feature>/tests/` helpers
server/features/contacts/use-cases/create-contact/tests/create-contact.e2e.test.ts
```

Behaviour that is no use case's business (every procedure is in the OpenAPI spec, a write logs its
event) is tested once, in `test/e2e/api.e2e.test.ts`, not per feature.

## Run the gates the change reaches

```bash
# WRONG — every suite after every task, ~4 min of mostly unrelated tests for a mapper fix
pnpm test:unit && pnpm test:integration && pnpm test:e2e && pnpm test:fullstack

# RIGHT — per task: unit (the Stop hook already runs lint and typecheck), plus what the change reaches
pnpm test:unit
```

| The change touches | Also run |
|---|---|
| repositories, `server/db/` (schema, migrations, seed), the CLI (`server/cli.ts`, `layers/platform/cli/`), platform adapters (`layers/platform/server/lib/*`) | `pnpm test:integration` |
| request handling (procedures, `server/api/`, middleware, auth), jobs, events, realtime, inbound/outbound | `pnpm test:e2e` (~2 min 20 s; `E2E_SKIP_BUILD=1` reuses an `.output` you just built) |
| multi-process behaviour (replicas, a worker or consumer dying mid-work, cross-replica realtime, the CronJob) | `pnpm test:fullstack` locally, see below |

CI (`.github/workflows/ci.yml`) runs all six gates on every PR in parallel (~4–4.5 min), so the PR is
the full gate; the full-stack suite otherwise runs only there.

Why: a full local gate was ~10 min of builds and deliberate waits (G0maa/udda#1). Running only the
suites a change can break keeps a task loop in seconds, and CI still runs everything before merge.

## Never mock the app's own services

```ts
// WRONG — the test proves the mock
vi.mock('../contact.repository', () => ({ insertContact: vi.fn().mockResolvedValue('uuid') }))

// RIGHT — server/features/contacts/tests/contact.repository.integration.test.ts uses a real pool
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL ?? 'postgres://postgres:password@localhost:55432/udda' })
```

Why: the bugs this stack had (55P04, the search sync race, SSR 403s) were all in the seams a mock
replaces. Stub only what you don't run: a third party without a local container.

## Red first

Write the test, run it, watch it fail for the reason you expect, then write the code. A bug fix
starts with a test that reproduces it (`server/features/contacts/search/tests/contact.sync.integration.test.ts` reproduces the sync race
with an uncommitted writer transaction).

## Clean up what the test created

Integration and e2e tests share the dev database. Track created ids and delete them in
`afterAll` (`created.push(uuid)`), use random names (`Race${randomUUID().slice(0, 8)}`) and own
Typesense collections (`test_contacts_<random>`). Shared helpers live in `test/support/`.

## Multi-process behaviour belongs in the full-stack suite

Replica switches, a worker killed mid-job, webhook → job → realtime and the reindex CronJob are
proven in `test/fullstack/`. Locally, package the host build instead of building the app in Docker:

```bash
# WRONG — pnpm install and a second nuxt build inside the image (~3 min)
docker compose --profile app up -d --build

# RIGHT — what CI does: copy .output into the `prebuilt` target (~6 s)
pnpm build
docker build --target prebuilt --build-context output=.output -t udda:local .
PROXY_PORT=3300 EXPORTS_DELAY_BEFORE_COMMIT_MS=8000 INBOUND_ACK_DELAY_MS=6000 docker compose --profile app up -d --no-build
```

Stop those services again before `pnpm test:e2e`, which shares the queues and the JetStream consumer.

## Test users

e2e signs in with test JWTs and cookies from `test/e2e/fixtures.ts` (`loginWithCookie('test-admin', …)`,
`test-viewer` has only `contact.read`). Use the viewer to prove permission gates.
