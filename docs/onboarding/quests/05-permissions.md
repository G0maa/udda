---
title: Procedures, roles and permission checks
track: core
order: 5
depends: [4]
---

## Goal
Expose your use cases as oRPC procedures and guard each one with `requirePermissions(PERMISSIONS.TODO_<ACTION>)`, after adding the `TODO_*` constants to `shared/app.permissions.ts`. Each procedure lives in its slice (`<action>.procedure.ts`) and only maps transport to a use case: input, the signed-in user, the database; the router is a map of those procedures. Then make the permissions real: a role that holds `todo.read` but not `todo.create`, and a sign-in through Zitadel that proves the difference. `authed` only says who the caller is; the permission check says what they may do.

## Look at
- `server/features/contacts/contact.router.ts`
- `server/features/contacts/use-cases/create-contact/create-contact.procedure.ts`
- `server/features/app.router.ts`
- `layers/platform/server/lib/api/permissions.ts`
- `server/features/users/user-resolver.ts`
- `.claude/rules/server/procedure.md`

## Hints
- Register your router in `server/features/app.router.ts`, or the contract implementation exists but nothing serves it.
- A new permission string grants nothing by itself. Roles keep their permissions in a column; read the rule on how existing roles get new ones, and how the seeded `Udda admin` role differs from a limited role.
- Zitadel proves who you are; the app's own tables decide what you may do. The resolver reads `user_role` and `role.permissions`, not Zitadel roles. Skim the README for the dev logins, and for the 403 a fresh Zitadel user gets on first login: it names the fix.
- For your own limited role and user, seed them like `Contact viewer` and `test-viewer` in `server/db/seed/dev.sql`, and add the user next to `USERS` in `test/support/env.ts`. Only the viewer fixture exists today.
- Domain errors, not `createError`: the not-found error from your use cases already maps to a response.

## Done when
- [ ] A `<action>.procedure.ts` per todo contract procedure, each with `requirePermissions`, collected in `server/features/<feature>/<entity>.router.ts` and mounted in `server/features/app.router.ts`, with the contract registered in `shared/app.contract.ts`.
- [ ] An e2e test you wrote fetches `/api/spec.json` and asserts your todo paths are in it, in the style of `test/e2e/api.e2e.test.ts`; run it with `pnpm test:e2e` (it builds the app).
- [ ] `shared/app.permissions.ts` lists your `TODO_*` permissions and a migration grants them to the roles that should have them (a custom SQL file from `pnpm exec drizzle-kit generate --custom --name <name>`, or in the table migration from quest 1); `pnpm cli:dev migrate` applies it.
- [ ] You signed in through Zitadel and called a todo procedure with allowed and forbidden permissions, and saw the 403 for the forbidden one.
- [ ] A test you wrote proves a user without `todo.create` gets 403 on create (an e2e case with the limited user you seeded, or an integration test on the middleware). Run it with `pnpm test:e2e` or `pnpm test:integration`.

## Further reading
- [oRPC: middleware](https://orpc.dev/docs/middleware)
- [Zitadel: OIDC endpoints and claims](https://zitadel.com/docs/apis/openidoauth/claims)
- [OpenID Connect: how it works](https://openid.net/developers/how-connect-works/)
