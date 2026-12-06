---
title: Get the stack running
track: core
order: 0
depends: []
---

## Goal
Go from a fresh clone to a signed-in admin and green unit and integration suites, using only the commands in the root README. Everything later builds on this stack, so understand what each step starts and why it is needed.

## Look at
- `README.md`
- `docker-compose.yaml`
- `.env.example`
- `scripts/zitadel-setup.mjs`
- `server/db/seed/dev.sql`
- `.claude/skills/local-env/SKILL.md`

## Hints
- `docker compose up -d` starts only the infrastructure. The `app` profile adds the application itself; read the compose file to see which services.
- Containers cannot reach your host's `localhost`, so the app services override the hosts in `.env` with in-network addresses. Find where.
- The admin's role is not created by hand. Follow `UDDA_DEV_ADMIN_USER_ID` from `zitadel-setup.mjs` into `dev.sql`.
- Zitadel is slow on its first start. Check `docker compose ps` and its logs, and wait for `docker/zitadel/admin.pat` before running the setup script.
- Never run `docker compose down -v`: it wipes the seeded data and the Zitadel volume.

## Done when
- [ ] You are signed in as `admin@udda.local` and the contacts page loads.
- [ ] `pnpm test:unit` passes.
- [ ] `pnpm test:integration` passes.
- [ ] You can say which compose services the `app` profile adds.

## Further reading
- [Docker Compose: profiles](https://docs.docker.com/compose/how-tos/profiles/)
- [Docker Compose: environment variables](https://docs.docker.com/compose/how-tos/environment-variables/)
- [Zitadel: self-hosting](https://zitadel.com/docs/self-hosting/deploy/overview)
