# Udda: full-stack Nuxt stack

**Udda** (عُدّة, a craftsman's kit) is a stack for personal and freelance projects: one Nuxt app built only on Nuxt built-ins and community packages.

## What it is

One Nuxt 4 app (4.6, Node `^22.22.3 || ^24.15.0 || >=26`), one image, run in three roles (web, worker, consumer). The repository proves it with a contacts module: CRUD, search, file uploads, CSV export, and events to and from other services.

| Concern | Choice |
|---|---|
| API | oRPC (contract-first, OpenAPI for mobile clients), JSON:API error body |
| Database | Postgres + Drizzle; migrations run by `cli.mjs migrate`, never on app startup |
| Background work | pg-boss jobs (outbox pattern: events and job enqueues in the caller's transaction), CronJob stand-in through `cli.mjs enqueue` |
| Search | Typesense: incremental sync job, alias-swap reindex |
| Files | S3 (SeaweedFS locally), presigned PUT straight from the browser, presigned downloads |
| Realtime | Postgres `NOTIFY` + server-sent events |
| Integrations | Signed webhooks and a NATS JetStream consumer through one inbox; outbound CloudEvents to JetStream |
| Auth | Zitadel; cookie session (`nuxt-auth-utils` 0.6, cookie `nuxt-auth-session` sealed with a secret derived from `NUXT_APP_SECRET`) as the main path, bearer SPA variant on `oidc-client-ts` |
| UI | Nuxt UI 4 (default theme) + Pinia Colada |
| Values | ISO date strings, zod `MonetarySchema` + `Intl` formatting, `libphonenumber-js` |

Layers: `layers/platform` (reusable server pieces, imports nothing from the app), `layers/ui` (Nuxt UI shell), `layers/notifications`.

## How it measures

Measured on the development machine with the local compose infrastructure:

| | Udda |
|---|---|
| Client JS | 1 415 KB / 391 KB gzip |
| Dev: first page ready | 11–14 s |
| Dev: hot reload | 0.79 s |
| Build | 29 s, 2.5 GB peak |
| JSON API (2 replicas) | p50 11–14 ms |
| SSR page | `/contacts` p50 293 ms, 34 req/s |
| Installed packages | 1 195 versions |
| Contacts module size | 1 505 API lines, 871 web lines |

Tests at every level run against real services: unit, integration (Postgres, Redis, S3, NATS, Typesense), e2e against a built server with worker and consumer processes, and a Playwright full-stack suite against two replicas, a worker and a consumer behind a proxy (13 tests, ~1.5 min).

## Known issues and conventions

- **Request handlers on `nuxt/server`:** every handler imports `defineEventHandler` and its helpers from `nuxt/server` and works on the portable `RequestEvent`, so it runs unchanged on Nuxt 5. Nitro plugins stay on `defineNitroPlugin`. The SSE endpoint returns a web `ReadableStream` (`layers/platform/server/lib/realtime/sse.ts`).
- **Dependencies are at least two weeks old:** `minimumReleaseAge: 20160` in `pnpm-workspace.yaml` makes pnpm refuse younger releases, transitive ones included.
- **Stale ids after hydration:** Reka UI ids generated under a component awaiting a server prefetch can mismatch and leave the notifications popover without an accessible name. Nuxt 4.6.4 with Vue 3.5.45 fixes it; `ssr-checks (d)` guards against a regression.
- **A failing server query fails the page:** Pinia Colada rethrows server-side query errors (`ssrCatchError: false`). Gate optional widgets on permissions, as the notifications bell is, or set `ssrCatchError` for them.
- **Buttons before hydration:** server-rendered actions are `disabled` until hydration (`useHydrated`), so early clicks are not lost.
- **Search is eventually consistent:** a change shows up in the list ~3 s after its commit. The sync re-reads a 60 s overlap, so writes that commit during a sync are not lost.
- **Migrations:** drizzle applies all pending migrations in one transaction. Don't use an enum value in the same run that adds it; `migrations.integration.test.ts` migrates a new database from scratch.
- **SSR cost:** not profiled yet. Check Nuxt UI's server render and the Typesense call before a traffic-heavy project.
- **`pnpm dev` start-up (11–14 s to the first page):** the time is Nuxt's, not the app's. Measured on warm caches:

  | Phase | Time |
  |---|---|
  | pnpm and Nuxt CLI | 0.6–0.8 s |
  | Config, modules, app, types, Vite bundle | ~1.8 s |
  | Nitro dev server build (mostly Rollup resolving imports) | 2.6–3.4 s |
  | "Ready", then the server bundle loads | +0.9 s |
  | All Nitro plugins (connections are lazy or role-gated) | ~1 ms |
  | First API response | 6.3–7.9 s |
  | First SSR page: Vite transforms the app (Vue SFCs, Tailwind/Nuxt UI CSS); Nuxt already warms the entry | 11–13.6 s |

  A browser's first load makes ~1 000 module requests; after the Vite dependency cache is cleared, a late-discovered dependency adds a reload (~14 s). After a lockfile change, pnpm's dependency check reruns `nuxt prepare` once (+4.3 s). No stable setting shortens the Nitro build or the first Vite render; Nuxt 5 / Nitro 3 moves the server build onto Vite.
- **CSV exports:** the formula guard also prefixes E.164 phone numbers with `'`.
- **Deploy notes:** a real S3 bucket needs a CORS rule for browser `PUT`s. Presigned PUTs can't limit file size (a POST policy can). Outbound deduplication covers only JetStream's 2-minute window.

## Working with an agent

The repository carries an agent harness: `.claude/CLAUDE.md` (also `AGENTS.md`) describes the stack, path-scoped rules in `.claude/rules/` show the patterns as WRONG/RIGHT examples from the contacts module, and skills cover a new feature, or one use case added to an existing one, end to end (`full-stack-feature`), the local environment (`local-env`) and dependency audits. A Stop hook runs `pnpm lint` (`@nuxt/eslint`, stylistic rules) and `pnpm typecheck` after every agent turn that changed files, and a unit test keeps the rules' globs and paths in step with the code.

## Local setup

See `.claude/CLAUDE.md` and the `local-env` skill. On NixOS, the Docker bridges must be trusted by the firewall (containers reach `zitadel.localhost` and `s3.localhost` through `host-gateway`), and Playwright needs `CHROMIUM_PATH` pointing at a Nix-built Chromium. A new Zitadel admin needs the `Udda admin` role granted by SQL.
