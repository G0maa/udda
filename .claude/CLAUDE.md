# Udda

**Udda** (عُدّة, a craftsman's kit) is my stack for personal and freelance projects: **one Nuxt 4 app** (web, API for mobile clients, background workers and event consumers) on Nuxt built-ins and community packages only. What it is, how it measures and its known issues: `docs/personal-stack.md`. A `contacts` module (CRUD, search, uploads, CSV export, events in and out) is the reference implementation for new features.

## Recommendations: lead with best practice, flag anti-patterns

When proposing options (tooling, structure, naming, libraries, patterns), the **recommended** option is what is best practice in the Nuxt/Vue/Node ecosystem, not what is closest to existing code or easiest to write. Flag anti-patterns explicitly ("this is unusual in Nuxt; most projects do X because Y"). If asked to implement something that is clearly an anti-pattern, push back and explain why before doing it.

## Layout

| Path | What |
|---|---|
| `app/` | Vue side: `pages/`, `layouts/`, `features/<feature>/` (queries, mutations, `<entity>.types.ts`, components), `composables/`, `middleware/`, `plugins/` |
| `server/features/<feature>/` | Server side per feature, as vertical slices: `use-cases/<verb>-<entity>/` (`.contract.ts`, `.procedure.ts`, `.use-case.ts`, `.repository.ts`, `.mapper.ts`, `.job.ts` + `.job-handler.ts`, `.cron.ts`, `.subscriber.ts`, `tests/`); at the root `<entity>.contract.ts` (map of the operations' contracts), `<feature>.registry.ts` (server-only lists: the router, `register<Entity>Subscribers()`, the job handlers), `<feature>.jobs.ts`, and what slices share (`<entity>.repository.ts`, `<entity>.schemas.ts` (the branded uuid and shared zod schemas), errors, events, `search/`, `tests/`) |
| `server/{events,jobs,plugins,api}/` | Central lists that spread the features' lists (`events/app.subscribers.ts`, `jobs/app.jobs.ts`, `jobs/app.job-handlers.ts`), Nitro plugins (inbound consumer), webhooks |
| `shared/` | `app.contract.ts` (aggregates the features' oRPC contracts, read by server, client and the OpenAPI spec; exports the inferred `ContractInputs` and `ContractOutputs`, plus the schemas a form validates with), `app.permissions.ts` (every permission) and `schemas/` (cross-feature zod kernel). Each feature owns `<entity>.contract.ts`, `use-cases/<verb>-<entity>/<verb>-<entity>.contract.ts` (with the zod schemas of that operation) and `<entity>.schemas.ts` (the branded uuid, plus schemas several slices, a feature-root file or another feature use), beside its server code |
| `server/db/` | Drizzle client, schema (`schema.ts` re-exports the features' `<entity>.table.ts`; `columns.ts`), `migrations/`, and `seed/` (dev and test data) |
| `server/cli.ts` | Entry bundled into `.output/cli.mjs` (migrate, seed, enqueue) |
| `layers/platform` | `@udda/platform`: auth, oRPC handler, Drizzle/pg, pg-boss jobs, events, realtime, files, search, inbox, outbound. Reusable: imports nothing from the app |
| `layers/ui` | Nuxt UI shell (dashboard layout, toasts, helpers) |
| `layers/notifications` | `@udda/notifications`: a full feature layer (server + client), imports the platform by package name |
| `docs/onboarding/` | Quests for building a feature module by hand; `scripts/onboarding-start.mjs` opens them as issues |
| `test/` | `e2e/` (flows across features and generic API checks), `fullstack/` (Playwright against compose), `integration/`, `support/`; other tests sit in `tests/` beside their code |

## Commands

```bash
pnpm dev                 # nuxt dev
pnpm build               # nuxt build + .output/cli.mjs
pnpm lint                # @nuxt/eslint (stylistic rules, no Prettier); pnpm lint:fix
pnpm typecheck           # nuxt typecheck (~15 s)
pnpm test:unit           # *.unit.test.ts
pnpm test:integration    # *.integration.test.ts against real services, files run serially
pnpm test:e2e            # builds the app once; starts worker and consumer processes
pnpm test:fullstack      # Playwright against the compose app profile; CI on every PR, locally only for multi-process changes
pnpm db:generate         # drizzle-kit migration from the tables re-exported by server/db/schema.ts
pnpm cli:dev migrate     # apply migrations + pg-boss queues (dev); built: node .output/cli.mjs migrate
pnpm cli:dev seed        # load server/db/seed/dev.sql (dev and test data)
```

Which suites a change needs (unit per task; integration, e2e, full-stack by what it touches): `.claude/rules/tests.md`.

## Stack conventions

- Everything (web, API for mobile, workers, consumers) lives in this one Nuxt app, run in three roles (`NUXT_ROLE` web, worker, consumer). No separate API service.
- Prefer Nuxt/Nitro built-ins, then community packages. No experimental Nitro features (e.g. `scheduledTasks`: crons are `cli.mjs enqueue` from a CronJob).
- `layers/platform` must not import from the root app (`app/`, `server/`, `shared/`).
- Multi-process problems must show up: test them with 2 web replicas, a worker and a consumer (the full-stack suite).
- Migrations run through the CLI, never on app startup.

## Rules and skills

Path-scoped rules in `.claude/rules/` load when you touch matching files: `server/` (procedures, use cases, repositories, events, jobs, search), `db/`, `platform/`, `app/` (data fetching, pages and components), `tests.md`, plus the global `comments.md` and `git-workflow.md`. Each section is a WRONG/RIGHT example with its reason, taken from the contacts module. Skills in `.claude/skills/`: `full-stack-feature` (a new feature, or one use case added to an existing one, end to end), `local-env` (bring the stack up, known environment failures), `resolve-npm-vulnerabilities`. A Stop hook runs `pnpm lint` and `pnpm typecheck` after any turn that changed files. `test/harness/harness.unit.test.ts` (unit suite) fails when a rule's globs match nothing, the harness names a path that no longer exists, a `.cron.ts` has no matching `cron-*` compose service (or the reverse), or a test is misnamed or misplaced.

## Local environment

- Infrastructure: `docker compose up -d` (Postgres `55432`, Redis `56379`, Zitadel `http://zitadel.localhost:58080`, S3 (SeaweedFS `weed mini`) `http://s3.localhost:59000`, which creates the bucket on start, admin UI `59001`, NATS `nats://localhost:54222` with JetStream, monitoring `http://localhost:58222`, Typesense `http://localhost:58108` (key `udda-typesense-key`)). Never `docker compose down -v` (wipes seeded data).
- Zitadel is configured from code: `node scripts/zitadel-setup.mjs --write` (needs `docker/zitadel/admin.pat`, written on first init). Human login `admin@udda.local` / `Password1!`. It also writes `UDDA_DEV_ADMIN_USER_ID` into `.env`; `pnpm cli:dev seed` then creates that user with the `Udda admin` role. After Zitadel is recreated, re-run `zitadel-setup.mjs --write` and `seed`. The integration and e2e suites seed their own test users (the database must be migrated).
- App replicas: `pnpm build`, `docker build --target prebuilt --build-context output=.output -t udda:local .`, then `PROXY_PORT=3300 docker compose --profile app up -d --no-build` (migrate, web1, web2, worker, consumer, proxy). The services read `.env` and override the in-network URLs. CronJob stand-in: `docker compose --profile cron run --rm cron-search-rebuild`. For the full-stack suite add `EXPORTS_DELAY_BEFORE_COMMIT_MS=8000 INBOUND_ACK_DELAY_MS=6000`. Stop the app services (`docker compose stop web1 web2 worker consumer proxy`) before `pnpm test:e2e`: they share the queues and the JetStream consumer.
- Local built server: `PORT=3200 node --env-file=.env .output/server/index.mjs`; a worker next to it: `PORT=3201 NUXT_ROLE=worker node --env-file=.env .output/server/index.mjs`. Port 3100 is taken on the dev machine.
- Outside-path proof for the platform layer: `node scripts/prove-outside-layer.mjs both` (ports 3210/3211).
- NixOS dev machine: the firewall must trust the Docker bridges (`networking.firewall.trustedInterfaces = [ "docker0" "br-+" ]` in your NixOS configuration), else containers cannot reach `zitadel.localhost` / `s3.localhost` through `host-gateway`. Playwright's downloaded Chromium does not run: set `CHROMIUM_PATH=$(nix build --no-link --print-out-paths nixpkgs#chromium)/bin/chromium`.
- Layers are pnpm workspace packages: `@udda/platform` (`layers/platform`) and `@udda/notifications` (`layers/notifications`).
