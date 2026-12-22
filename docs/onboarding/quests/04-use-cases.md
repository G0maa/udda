---
title: Errors, mappers and use cases
track: core
order: 4
depends: [3]
---

## Goal
Build the application layer for todos: typed domain errors, mappers from rows to contract types, and one use case per operation. Use cases are plain exported functions that take the database first, so a procedure, a job or a test can call them. A write is a single transaction. They check only the rules the zod schema cannot, such as a todo that does not exist or belongs to someone else, and they return contract types, never raw rows.

## Look at
- `server/features/contacts/use-cases/`
- `server/features/contacts/contact.errors.ts`
- `server/features/contacts/contact.mappers.ts`
- `.claude/rules/server/use-case.md`

## Hints
- One folder per action (a slice): `use-cases/<verb>-<entity>/<verb>-<entity>.use-case.ts`, with its `tests/` beside it. Slices never import each other: code two of them need goes to the feature root.
- A repository returns `null` or `false` for a missing row. The use case turns that into your not-found error, which maps to a 404.
- Mappers are pure, so they are the cheapest thing to unit test.
- Do not wire procedures yet. Test the use cases by calling them with a database, which is why they take it as an argument.

## Done when
- [ ] A not-found error exists for todos, with its own `code`.
- [ ] A mapper turns a todo row into the contract's output type, with a unit test (`*.unit.test.ts`) in the feature's `tests/`.
- [ ] Create, view (detail and list), update and delete use cases exist, one function each.
- [ ] Writes run inside one `db.transaction`.
- [ ] `pnpm test:unit` passes with your mapper test, and `pnpm test:integration` with any use-case tests you add.

## Further reading
- [Drizzle: transactions](https://orm.drizzle.team/docs/transactions)
- [Zod: inferring types](https://zod.dev/api)
