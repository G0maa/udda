---
name: local-env
description: Bring the local stack up (infrastructure, Zitadel, app replicas) and fix it when it breaks. Use when starting work on a fresh machine or after a reinstall, or when Docker services, Zitadel login, containers, Playwright or tests fail for environment reasons.
---

# Local environment

Ports and credentials are listed in `.claude/CLAUDE.md` ("Local environment"). This skill is the
order of operations and the known failures.

## From nothing to a working dev server

1. `cp .env.example .env` (and `cp .env.docker.example .env.docker` for the app profile).
2. `docker compose up -d` and wait until `docker compose ps` shows Postgres, Redis, Zitadel,
   MinIO, NATS and Typesense running (`minio-init` exits after creating the bucket).
3. `node scripts/zitadel-setup.mjs --write`: configures the Zitadel project, apps and users from
   code and writes the client ids into `.env` and `.env.docker`. Needs `docker/zitadel/admin.pat`,
   which Zitadel writes on its first start.
4. `pnpm install` then `pnpm cli:dev migrate && pnpm cli:dev seed` (migrations, pg-boss queues,
   search collections, outbound stream, then dev and test data).
5. `pnpm dev`, sign in as `admin@udda.local` / `Password1!`.
6. A brand-new Zitadel admin has no app role and gets 403: grant it and drop the cached role.

   ```bash
   docker compose exec -T postgres psql -U postgres -d udda -c "INSERT INTO user_role (user_uuid, role_uuid) SELECT u.uuid, r.uuid FROM \"user\" u, role r WHERE u.email = 'admin@udda.local' AND r.name = 'Udda admin'"
   docker compose exec -T redis redis-cli --scan --pattern 'udda:user-role.*' | xargs -r docker compose exec -T redis redis-cli del
   ```

## Fresh database

The database starts from one baseline migration plus `cli seed`. To rebuild it: `docker compose up -d postgres`,
`pnpm cli:dev migrate && pnpm cli:dev seed`, then the Zitadel admin `user_role` insert from step 6.

Postgres data is on the volume `postgres-udda`. Zitadel keeps its data in the same server, so a new volume
means a fresh Zitadel too: run `node scripts/zitadel-setup.mjs --write` again (needs
`docker/zitadel/admin.pat`, written on Zitadel's first init), then migrate, seed and grant the admin
role after its first login. Delete stale Redis caches (`udda:user-*`, `udda:role.*`), which cause FK errors in
tests after a database reset. On a machine that still has the old `postgres-data` volume, remove it with
`docker volume rm udda_postgres-data` once nothing needs it.

## App replicas and the full-stack suite

```bash
PROXY_PORT=3300 EXPORTS_DELAY_BEFORE_COMMIT_MS=8000 INBOUND_ACK_DELAY_MS=6000 docker compose --profile app up -d --build
pnpm test:fullstack
docker compose stop web1 web2 worker consumer proxy    # before pnpm test:e2e
```

Never `docker compose down -v`, and don't `--profile app stop` (it also stops the infrastructure).

## Symptoms and causes

| Symptom | Cause | Fix |
|---|---|---|
| `migrate` fails with `55P04 unsafe use of new value` on a new database | a migration uses an enum value added earlier in the same run | see `.claude/rules/db/migrations.md` |
| Zitadel exits on the first start: `failed to connect to user=postgres … connection refused` | it started while Postgres ran its first-time init (no retry) | fixed by the Postgres healthcheck + `service_healthy` in compose; if it recurs, `docker compose up -d` again |
| containers time out on `zitadel.localhost` / `minio.localhost` (login, uploads, worker jobs) | the NixOS firewall drops container → host traffic via `host-gateway` | `networking.firewall.trustedInterfaces = [ "docker0" "br-+" ]` in your NixOS configuration, rebuild |
| Playwright: `error while loading shared libraries: libglib-2.0.so.0` | Playwright's downloaded Chromium on NixOS | `export CHROMIUM_PATH=$(nix build --no-link --print-out-paths nixpkgs#chromium)/bin/chromium` |
| 403 on every page right after login | the user has no app role | step 6 above |
| e2e: jobs or inbound events handled by the wrong process, flaky counts | the compose app profile is still running and shares the queues and JetStream consumer | stop the app services |
| `NUXT_E8012` from a request handler | the handler mixes auto-imported h3 helpers with `nuxt/server` ones | import `defineEventHandler` and every helper from `nuxt/server` (`.claude/rules/platform/layer.md`) |
| everything is gone after a reinstall (volumes, network, browsers) | Docker volumes and the Playwright cache don't survive | run "From nothing" again |
| port 3100 in use | taken on the dev machine | built server on 3200, worker on 3201 |

## Not environment problems

If the stack is up and a test still fails, it is a code problem: use the failing test's output,
not this skill.
