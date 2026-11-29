# Udda

**Udda** (عُدّة, a craftsman's kit): a full-stack starter for personal and freelance projects. One Nuxt 4 app is the website, the typed API for mobile clients, the background workers and the event consumers, on Nuxt built-ins and community packages only.

## Quick start

```bash
docker compose up -d            # Postgres, Redis, Zitadel, MinIO, NATS, Typesense
cp .env.example .env
# wait until Zitadel is up (docker/zitadel/admin.pat exists), then:
node scripts/zitadel-setup.mjs --write
pnpm install
pnpm cli:dev migrate && pnpm cli:dev seed
pnpm dev
```

Sign in as `admin@udda.local` / `Password1!`. A new Zitadel admin has no app role and gets 403 on first login: grant it with the `user_role` insert in the "Local environment" section of [.claude/CLAUDE.md](.claude/CLAUDE.md), and delete its `udda:user-role.<uuid>` Redis key. The full local setup, ports and known environment failures are in [.claude/CLAUDE.md](.claude/CLAUDE.md) and `.claude/skills/local-env/SKILL.md`.

## Where to look

- What the stack is, how it measures, known issues: [docs/personal-stack.md](docs/personal-stack.md)
- Commands, layout, agent rules and skills: [.claude/CLAUDE.md](.claude/CLAUDE.md), also `AGENTS.md`
- Reference feature: the `contacts` module (`server/features/contacts`, `app/features/contacts`)
- Learn Udda by building a feature module yourself: [onboarding/README.md](onboarding/README.md)
