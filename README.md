# Udda

[![CI](https://github.com/G0maa/udda/actions/workflows/ci.yml/badge.svg)](https://github.com/G0maa/udda/actions/workflows/ci.yml)

**Udda** (عُدّة, a craftsman's kit): a full-stack starter for personal and freelance projects. One Nuxt 4 app is the website, the typed API for mobile clients, the background workers and the event consumers, on Nuxt built-ins and community packages only.

## Quick start

```bash
pnpm install
cp .env.example .env
docker compose up -d            # infrastructure only; the app runs with `pnpm dev`, or as replicas with `--profile app`
# wait until Zitadel is up (docker/zitadel/admin.pat exists), then:
node scripts/zitadel-setup.mjs --write
pnpm cli:dev migrate && pnpm cli:dev seed
pnpm dev
```

Sign in as `admin@udda.local` / `Password1!`; the seed gives this user the `Udda admin` role. One `.env` serves the host and the containers; compose overrides the in-network addresses. The full local setup, ports and known environment failures are in [.claude/CLAUDE.md](.claude/CLAUDE.md) and `.claude/skills/local-env/SKILL.md`.

## Where to look

- What the stack is, how it measures, known issues: [docs/personal-stack.md](docs/personal-stack.md)
- Commands, layout, agent rules and skills: [.claude/CLAUDE.md](.claude/CLAUDE.md), also `AGENTS.md`
- Reference feature: the `contacts` module (`server/features/contacts`, `app/features/contacts`)
- Learn Udda by building a feature module yourself: [docs/onboarding/README.md](docs/onboarding/README.md)

## Layout

| Directory | Why it is there |
|---|---|
| `app/` | Nuxt 4 app directory: pages, layouts and the client side of each feature |
| `server/` | Nitro server: features as vertical slices, the database (`server/db/`) and the CLI entry (`server/cli.ts`) |
| `shared/` | Nuxt 4 shared directory: the oRPC contract read by server, client and the OpenAPI spec |
| `layers/` | Nuxt layers, each a pnpm workspace package: the reusable platform, the UI shell, notifications |
| `i18n/` | `@nuxtjs/i18n` locale files, in the module's default place |
| `test/` | Tests that span features (e2e, full-stack, integration) and their shared support; other tests sit in `tests/` beside their code |
| `docs/` | The stack overview, design specs, and the onboarding quests |
| `scripts/` | Local setup and maintenance scripts (Zitadel setup, outside-layer proof, quest issues) |
| `docker/` | Config files that `docker-compose.yaml` mounts (Caddy, the Zitadel PAT folder) |
| `.claude/` | Agent rules and skills, also read through `AGENTS.md` |
| `.github/` | CI workflows and their actions |

**Why a CLI:** migrations and cron jobs run as one-off commands from the built image (`node .output/cli.mjs migrate` as a Job before rollout, `enqueue` from a CronJob). Migrations never run on app startup, where replicas would race; Nitro's `scheduledTasks` is experimental; and the runtime image has no `drizzle-kit`, so the CLI is bundled with everything it needs.
