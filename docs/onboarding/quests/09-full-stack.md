---
title: The finished feature in a browser
track: core
order: 9
depends: [8]
---

## Goal
Prove the whole feature once, in a browser, against the replicated app. Udda tests against real services and never mocks its own code, so the levels differ by how much of the system runs: nothing, the database and queues, a built server, or every process behind a proxy. Pick the lowest level that can fail for the reason you care about, and add a higher one only where the lower cannot see the bug. Your slices already have their own tests, so this level needs one flow, not every case again.

## Look at
- `.claude/rules/tests.md`
- `test/fullstack/contacts.spec.ts`
- `test/fullstack/support/`
- `playwright.fullstack.config.ts`

## Hints
- List the tests you already have and the behaviour each one proves. What is left that only a browser can show?
- The contacts spec waits for the search sync before it looks at the list. Your list reads Postgres; do you need that wait?
- `pnpm test:fullstack` needs the compose app profile running from your own build; the tests rule has the commands. Stop the app containers again before `pnpm test:e2e` (`docker compose stop web1 web2 worker consumer proxy`): they share the queues and the JetStream consumer.
- Tests share the dev database. Track what you create and delete it in `afterAll`, with random names. Since quest 08 every write also leaves an event in `domain_event_log`.

## Done when
- [ ] One spec in `test/fullstack/` creates, edits and deletes a todo in a browser.
- [ ] `pnpm test:fullstack` passes locally or in your pull request's CI run.
- [ ] None of your todo tests, at any level, leave rows behind.
- [ ] You can say, for each behaviour you tested, why that level was the right one.

## Further reading
- [Vitest: guide](https://vitest.dev/guide/)
- [Nuxt: testing](https://nuxt.com/docs/4.x/getting-started/testing)
- [Playwright: writing tests](https://playwright.dev/docs/writing-tests)
