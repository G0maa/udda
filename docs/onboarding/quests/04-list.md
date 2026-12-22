---
title: List todos
track: core
order: 4
depends: [3]
---

## Goal
Show the todos that quest 03 could only confirm with a toast. This is your first read, so it is the first code that has to skip soft-deleted rows, and the first that returns many: it needs an order, a page and a total. You also decide whose todos the list shows, a rule that later quests follow. In the browser, reads are Pinia Colada queries whose keys start with the feature's name, so one mutation can refresh everything the feature shows.

## Look at
- `server/features/contacts/use-cases/view-contact-index/`
- `shared/schemas/pagination.schema.ts`
- `app/features/contacts/contact.queries.ts`
- `app/features/contacts/components/ContactTable.vue`
- `.claude/rules/server/repository.md`
- `.claude/rules/app/data-fetching.md`

## Hints
- `view-contact-index` reads Typesense. Follow its contract and pagination, but query Postgres; the search side quest makes that switch later.
- Without a stable order, two pages can show the same row. What happens when two todos were created in the same millisecond?
- Only the signed-in user's todos, or everyone's? Decide, and write the test that would fail if someone changed it.
- Your create mutation has had nothing to refresh until now. Decide what it invalidates, and why the feature root is enough.
- A query that fails during server rendering turns the whole page into an error. Your limited user may read todos; what does `USERS.viewer` see?

## Done when
- [ ] The operation is in the feature's contract and router, with pagination in its input and `meta` in its output.
- [ ] An integration test shows that a soft-deleted todo is not listed; `pnpm test:integration` passes.
- [ ] A test pins whose todos are listed.
- [ ] The slice's e2e test shows that paging returns the right items and `meta`, and that `USERS.viewer`, who has no todo permissions, gets a 403; `pnpm test:e2e` passes.
- [ ] In `pnpm dev` the page shows the todos, and a new one appears without a reload.

## Further reading
- [Drizzle: select](https://orm.drizzle.team/docs/select)
- [Pinia Colada: queries](https://pinia-colada.esm.dev/guide/queries.html)
