---
title: oRPC contract and the OpenAPI spec
track: core
order: 2
depends: [1]
---

## Goal
Define the todo API as an oRPC contract before any server code exists. In Udda the contract in `shared/contract/` is the single source of truth: the server implements it, the typed client calls it, and the OpenAPI document that mobile clients read is generated from it. Decide the operations (create, list, detail, update, delete), their paths under `/v1/…`, and zod schemas for every input and output.

## Look at
- `shared/contract/contact.ts`
- `shared/contract/index.ts`
- `.claude/rules/server/procedure.md`
- `test/e2e/api.test.ts`

## Hints
- Every procedure needs `.route({ method, path })`. Add an `.output` whenever it returns a body, or the spec says nothing about the response. An operation that returns nothing uses `successStatus: 204` and no output, as `contact` update and delete do.
- Reuse shared schemas such as the pagination in `shared/contract/pagination.ts` for the list operation.
- Register the todo contract in `shared/contract/index.ts`, otherwise nothing sees it.
- Find where the spec is served in `layers/platform/server/lib/api/handler.ts`, then open it with the dev server running.

## Done when
- [ ] `shared/contract/<feature>.ts` defines the todo operations with zod input and output.
- [ ] Each operation has a method, a `/v1/…` path, a tag and a summary.
- [ ] The contract is registered in `shared/contract/index.ts`.
- [ ] You wrote an e2e test that fetches the spec and asserts your todo paths are in it, in the style of the OpenAPI test in `test/e2e/api.test.ts`.
- [ ] `pnpm test:e2e` passes with your test (it builds the app), and `pnpm typecheck` passes.

## Further reading
- [oRPC: contract-first procedures](https://orpc.dev/docs/contract/procedure)
- [oRPC: OpenAPI specification](https://orpc.dev/docs/openapi/specification)
- [oRPC: OpenAPI routing](https://orpc.dev/docs/openapi/routing)
- [Zod: defining schemas](https://zod.dev/api)
