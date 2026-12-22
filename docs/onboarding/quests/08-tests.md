---
title: Tests across the levels
track: core
order: 8
depends: [6, 7]
---

## Goal
Cover todos at the level where each behaviour is cheapest to prove. Udda tests against real services and never mocks its own code, so the levels differ by how much of the system runs: nothing, the database and queues, a built server, or the whole replicated app in a browser. Pick the lowest level that can fail for the reason you care about, and add a higher one only where the lower cannot see the bug.

## Look at
- `.claude/rules/tests.md`
- `server/features/contacts/use-cases/create-contact/tests/create-contact.e2e.test.ts`
- `test/fullstack/contacts.spec.ts`
- `test/support/contacts.ts`

## Hints
- Your earlier quests already left unit and integration tests. List them, and note what is still untested: API shape, permission gates, the browser flow.
- `pnpm test:e2e` builds the app and starts its own worker and consumer. Stop the app containers first (`docker compose stop web1 web2 worker consumer proxy`): they share the queues and the JetStream consumer.
- `pnpm test:fullstack` runs Playwright against the compose app profile. It builds the Docker image locally, so it is slow; run it once at the end. Multi-process behaviour (two replicas, a worker) is what only this level proves.
- Tests share the dev database. Track what you create and delete it in `afterAll`, with random names.

## Done when
- [ ] E2e tests of the todo API, one `<verb>-<entity>.e2e.test.ts` per slice in `use-cases/<verb>-<entity>/tests/` (flows across features go in `test/e2e/`), cover create, read, update, delete and one forbidden call with the limited user you seeded in quest 5; `pnpm test:e2e` passes.
- [ ] A full-stack spec drives the todo page in a browser (create, edit, delete); `pnpm test:fullstack` passes locally.
- [ ] Your tests leave no rows behind.
- [ ] You can say, for each behaviour you tested, why that level was the right one.

## Further reading
- [Vitest: guide](https://vitest.dev/guide/)
- [Nuxt: testing](https://nuxt.com/docs/4.x/getting-started/testing)
- [Playwright: writing tests](https://playwright.dev/docs/writing-tests)
