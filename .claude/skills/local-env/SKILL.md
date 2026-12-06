---
name: local-env
description: Bring the local stack up (infrastructure, Zitadel, app replicas) and fix it when it breaks. Use when starting work on a fresh machine or after a reinstall, or when Docker services, Zitadel login, containers, Playwright or tests fail for environment reasons.
---

# Local environment

Ports and credentials are listed in `.claude/CLAUDE.md` ("Local environment"). This skill is the
order of operations and the known failures.

## From nothing to a working dev server

1. `cp .env.example .env` (the app profile reads it too and overrides the in-network URLs).
2. `docker compose up -d` and wait until `docker compose ps` shows Postgres, Redis, Zitadel,
   SeaweedFS (healthy once its bucket exists), NATS and Typesense running.
3. `node scripts/zitadel-setup.mjs --write`: configures the Zitadel project, apps and users from
   code and writes the client ids and `UDDA_DEV_ADMIN_USER_ID` into `.env`. Needs `docker/zitadel/admin.pat`,
   which Zitadel writes on its first start.
4. `pnpm install` then `pnpm cli:dev migrate && pnpm cli:dev seed` (migrations, pg-boss queues,
   search collections, outbound stream, then dev data; the seed creates the admin with the `Udda admin` role).
5. `pnpm dev`, sign in as `admin@udda.local` / `Password1!`.

The test suites seed their own test users; integration and e2e fail fast if the database is not migrated.

## Fresh database

The database starts from one baseline migration plus `cli seed`. To rebuild it: `docker compose up -d postgres`,
`pnpm cli:dev migrate && pnpm cli:dev seed`.

Postgres data is on the volume `postgres-udda`. Zitadel keeps its data in the same server, so a new volume
means a fresh Zitadel too: run `node scripts/zitadel-setup.mjs --write` again (needs
`docker/zitadel/admin.pat`, written on Zitadel's first init), then migrate and seed (the seed relinks the admin to the new Zitadel ID). Delete stale Redis caches (`udda:user-*`, `udda:role.*`), which cause FK errors in
tests after a database reset. On a machine that still has the old `postgres-data` volume, remove it with
`docker volume rm udda_postgres-data` once nothing needs it.

## App replicas and the full-stack suite

The suite's home is CI (`.github/workflows/ci.yml`, job `fullstack`); locally, only when
multi-process behaviour changes (`.claude/rules/tests.md`). The image packages the host build
(`prebuilt` target), as CI does; don't `--build` the app in Docker:

```bash
pnpm build
docker build --target prebuilt --build-context output=.output -t udda:local .
PROXY_PORT=3300 EXPORTS_DELAY_BEFORE_COMMIT_MS=8000 INBOUND_ACK_DELAY_MS=6000 docker compose --profile app up -d --no-build
pnpm test:fullstack
docker compose stop web1 web2 worker consumer proxy    # before pnpm test:e2e
```

Never `docker compose down -v`, and don't `--profile app stop` (it also stops the infrastructure).

## Symptoms and causes

| Symptom | Cause | Fix |
|---|---|---|
| `migrate` fails with `55P04 unsafe use of new value` on a new database | a migration uses an enum value added earlier in the same run | see `.claude/rules/db/migrations.md` |
| Zitadel exits on the first start: `failed to connect to user=postgres … connection refused` | it started while Postgres ran its first-time init (no retry) | fixed by the Postgres healthcheck + `service_healthy` in compose; if it recurs, `docker compose up -d` again |
| containers time out on `zitadel.localhost` / `s3.localhost` (login, uploads, worker jobs) | the NixOS firewall drops container → host traffic via `host-gateway` | `networking.firewall.trustedInterfaces = [ "docker0" "br-+" ]` in your NixOS configuration, rebuild |
| `Bind for :::59000 failed: port is already allocated` after pulling the SeaweedFS switch | the old `minio` container is an orphan still holding the port | `docker compose up -d --remove-orphans`; the uploads in the old `udda_minio-data-pgsty` volume are not migrated (dev data: re-seed, re-upload), `docker volume rm udda_minio-data-pgsty` once you don't need them |
| Playwright: `error while loading shared libraries: libglib-2.0.so.0` | Playwright's downloaded Chromium on NixOS | `export CHROMIUM_PATH=$(nix build --no-link --print-out-paths nixpkgs#chromium)/bin/chromium` |
| 403 on every page right after login | the user has no app role | step 6 above |
| e2e: jobs or inbound events handled by the wrong process, flaky counts | the compose app profile is still running and shares the queues and JetStream consumer | stop the app services |
| `NUXT_E8012` from a request handler | the handler mixes auto-imported h3 helpers with `nuxt/server` ones | import `defineEventHandler` and every helper from `nuxt/server` (`.claude/rules/platform/layer.md`) |
| everything is gone after a reinstall (volumes, network, browsers) | Docker volumes and the Playwright cache don't survive | run "From nothing" again |
| port 3100 in use | taken on the dev machine | built server on 3200, worker on 3201 |

## Not environment problems

If the stack is up and a test still fails, it is a code problem: use the failing test's output,
not this skill.
