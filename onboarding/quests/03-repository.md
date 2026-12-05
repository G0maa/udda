---
title: Repository and soft delete
track: core
order: 3
depends: [2]
---

## Goal
Write the data access for todos as plain functions over Drizzle, with no business rules in them. Each function takes a `DrizzleExecutor` first, so the same query serves a read endpoint and a transaction. Deleted todos must never be read or updated, and writes stamp UTC time explicitly. Prove it with an integration test against the real database.

## Look at
- `server/features/contacts/contact.repository.ts`
- `server/features/contacts/tests/contact.repository.integration.test.ts`
- `.claude/rules/server/repository.md`

## Hints
- Put the "not deleted" condition in one predicate (`alive()` in the reference) and use it in find, update and delete alike. Think about what an update without it would do.
- Timestamps written with `now()` go through the session time zone; `utcNow` in the reference exists for that reason.
- Return the row or `null`, and for writes whether a row changed. Let the use case decide that missing means an error.
- Export the row and value types from the table so mappers and use cases share them.

## Done when
- [ ] `server/features/<feature>/<feature>.repository.ts` has insert, find, update and soft-delete functions, each taking a `DrizzleExecutor`. The list query may live there or in its use-case folder, as the rules allow.
- [ ] Every read and write ignores soft-deleted rows.
- [ ] An integration test covers a soft-deleted todo staying invisible and not updatable.
- [ ] `pnpm test:integration` passes with your test (it needs `docker compose up -d`).

## Further reading
- [Drizzle: select](https://orm.drizzle.team/docs/select)
- [Drizzle: update](https://orm.drizzle.team/docs/update)
- [Drizzle: transactions](https://orm.drizzle.team/docs/transactions)
