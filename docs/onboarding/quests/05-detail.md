---
title: View one todo
track: core
order: 5
depends: [4]
---

## Goal
Give each todo its own page. This is the first use case that can miss: the id may be unknown, deleted, or belong to someone else. The repository only reports that there is no such row, and the use case decides that this is an error, because another caller might want to skip it instead. The error has its own `code`, which clients switch on, and it reaches them as a 404.

## Look at
- `server/features/contacts/use-cases/view-contact-detail/`
- `server/features/contacts/contact.errors.ts`
- `server/features/contacts/contact.repository.ts`
- `app/pages/contacts/[contactUuid].vue`
- `.claude/rules/server/use-case.md`

## Hints
- Return `null` from the repository for a missing row, and throw a domain error from the use case, not `createError`. The procedure rule says what `createError` loses.
- Write one predicate for "this todo, not deleted", as `alive()` does. Only this slice needs it today, so where does it belong?
- Someone else's todo must follow the choice you made for the list. If you hide it, consider what a 403 would reveal that a 404 doesn't.
- To test that, insert a row with another owner through the database. The API only creates todos for the caller.

## Done when
- [ ] The operation is in the contract and router, and a todo that isn't there gives a not-found error with its own `code`.
- [ ] If the response has a different shape from the row, a mapper builds it and a unit test covers it; `pnpm test:unit` passes.
- [ ] An integration test shows that a soft-deleted todo is not found; `pnpm test:integration` passes.
- [ ] The slice's e2e test covers a 200, a 404 for an unknown id, someone else's todo, and a 403 as `USERS.viewer`; `pnpm test:e2e` passes.
- [ ] In `pnpm dev` the list links to the detail page.

## Further reading
- [Drizzle: select](https://orm.drizzle.team/docs/select)
- [Pinia Colada: queries](https://pinia-colada.esm.dev/guide/queries.html)
