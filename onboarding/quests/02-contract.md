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

## Hints
- Every procedure needs `.route({ method, path })` and an `.output`. Without an output schema the spec says nothing about the response.
- Reuse shared schemas such as the pagination in `shared/contract/pagination.ts` for the list operation.
- Register the todo contract in `shared/contract/index.ts`, otherwise nothing sees it.
- Find where the spec is served in `layers/platform/server/lib/api/handler.ts`, then open it with the dev server running.

## Done when
- [ ] `shared/contract/<feature>.ts` defines the todo operations with zod input and output.
- [ ] Each operation has a method, a `/v1/…` path, a tag and a summary.
- [ ] The contract is registered in `shared/contract/index.ts`.
- [ ] After `pnpm dev`, your todo paths appear in the OpenAPI JSON served by the app.
- [ ] `pnpm typecheck` passes.

## Further reading
- [oRPC: contract-first procedures](https://orpc.dev/docs/contract/procedure)
- [oRPC: OpenAPI specification](https://orpc.dev/docs/openapi/specification)
- [oRPC: OpenAPI routing](https://orpc.dev/docs/openapi/routing)
- [Zod: defining schemas](https://zod.dev/api)
