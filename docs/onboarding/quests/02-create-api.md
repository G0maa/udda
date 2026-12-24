---
title: Create a todo, from contract to API
track: core
order: 2
depends: [1]
---

## Goal
Build your first use case on the server, as one slice: a folder that holds everything the action needs, so it can be read, changed or deleted by itself. The contract says what goes in and out; the server implements it, the typed client calls it, and the OpenAPI document is generated from it. The procedure only maps transport to the use case: input, the signed-in user, the database. The use case holds the rules and the transaction, and the repository holds the queries and decides nothing. `authed` says who the caller is; the permission check on the procedure says what they may do.

## Look at
- `server/features/contacts/use-cases/create-contact/`
- `server/features/contacts/contact.schemas.ts`
- `server/features/contacts/contact.contract.ts`
- `server/features/contacts/contacts.registry.ts`
- `server/features/contacts/contact.mappers.ts`
- `server/features/contacts/contact.repository.ts`
- `shared/app.contract.ts`
- `server/features/app.router.ts`
- `.claude/rules/server/procedure.md`
- `.claude/rules/server/use-case.md`
- `.claude/rules/server/repository.md`
- `.claude/rules/tests.md`

## Hints
- Work contract first, and register the feature's contract and router straight away. The router must implement every key of the contract, so put only `create` in it: an operation you have not built yet does not belong there.
- Your `todo.schemas.ts` holds only the brand so far. `contact.schemas.ts` also has an input schema, because several slices share it. Yours has one user so far, so where does the procedure rule put it?
- The owner is the signed-in user, never part of the input. What could a caller do if it were?
- There is no read endpoint yet, so let your e2e test check the stored row through the database.
- `create-contact` also checks files and emits an event. Todos need neither here; events are quest 08.
- Zitadel proves who you are, but the app's own tables decide what you may do. If you get a 403 right after signing in, your user has no role in those tables: run `node scripts/zitadel-setup.mjs --write`, then `pnpm cli:dev seed`.

## Done when
- [ ] A `POST` under `/v1/…` has a method, path, tag, summary, and zod input and output, and answers 201.
- [ ] The use case writes inside one `db.transaction`.
- [ ] A unit test covers the mapper from request to row; `pnpm test:unit` passes.
- [ ] The slice's `<verb>-<entity>.e2e.test.ts` covers a 201 with the stored row and its owner, a 400 on invalid input, and a 403 as your limited user.
- [ ] `pnpm test:e2e` passes, including the check in `test/e2e/api.e2e.test.ts` that every registered procedure is in the OpenAPI document. Stop the app containers first if they run (`docker compose stop web1 web2 worker consumer proxy`): they share the queues with the suite.
- [ ] You signed in through Zitadel as `admin@udda.local` and called it yourself. There is no page yet, but a `fetch` from the browser console of a signed-in page sends your session.
- [ ] Your tests leave no rows behind.

## Further reading
- [oRPC: contract-first procedures](https://orpc.dev/docs/contract/procedure)
- [oRPC: middleware](https://orpc.dev/docs/middleware)
- [oRPC: OpenAPI routing](https://orpc.dev/docs/openapi/routing)
- [Zod: defining schemas](https://zod.dev/api)
- [Drizzle: transactions](https://orm.drizzle.team/docs/transactions)
