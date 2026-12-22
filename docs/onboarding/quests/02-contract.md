---
title: oRPC contract and the OpenAPI spec
track: core
order: 2
depends: [1]
---

## Goal
Define the todo API as an oRPC contract before any server code exists. In Udda the contract (in each feature, aggregated in `shared/app.contract.ts`) is the single source of truth: the server implements it, the typed client calls it, and the OpenAPI document that mobile clients read is generated from it. Decide the operations (create, list, detail, update, delete), their paths under `/v1/…`, and zod schemas for every input and output.

## Look at
- `server/features/contacts/contact.schemas.ts`
- `server/features/contacts/contact.contract.ts`
- `server/features/contacts/use-cases/create-contact/create-contact.contract.ts`
- `shared/app.contract.ts`
- `.claude/rules/server/procedure.md`

## Hints
- Every procedure needs `.route({ method, path })`. Add an `.output` whenever it returns a body, or the spec says nothing about the response. An operation that returns nothing uses `successStatus: 204` and no output, as `contact` update and delete do.
- Ids in the schemas are `TodoUuid` from `todo.uuid.ts`, not `z.uuid()`.
- Reuse shared schemas such as the pagination in `shared/schemas/pagination.schema.ts` for the list operation.
- Do not register the contract in `shared/app.contract.ts` yet: the router in `server/features/app.router.ts` must then implement every key, so `pnpm typecheck` fails until quest 5 adds it. Register it there.
- The OpenAPI spec is generated from the implemented router (`layers/platform/server/lib/api/handler.ts`), so it shows your todo paths only after quest 5.

## Done when
- [ ] `server/features/<feature>/<entity>.schemas.ts`, `<entity>.contract.ts` and a `.contract.ts` per use case define the todo operations with zod input and output.
- [ ] Each operation has a method, a `/v1/…` path, a tag and a summary.
- [ ] A unit test you wrote parses a valid and an invalid input with one of your schemas; run it with `pnpm test:unit`.
- [ ] `pnpm typecheck` passes.

## Further reading
- [oRPC: contract-first procedures](https://orpc.dev/docs/contract/procedure)
- [oRPC: OpenAPI specification](https://orpc.dev/docs/openapi/specification)
- [oRPC: OpenAPI routing](https://orpc.dev/docs/openapi/routing)
- [Zod: defining schemas](https://zod.dev/api)
