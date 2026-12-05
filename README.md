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
- Learn Udda by building a feature module yourself: [onboarding/README.md](onboarding/README.md)
