---
title: Procedures, roles and permission checks
track: core
order: 5
depends: [4]
---

## Goal
Expose your use cases as oRPC procedures and guard each one with `requirePermissions('todo.<action>')`. The router only maps transport to a use case: input, the signed-in user, the database. Then make the permissions real: a role that holds `todo.read` but not `todo.create`, and a sign-in through Zitadel that proves the difference. `authed` only says who the caller is; the permission check says what they may do.

## Look at
- `server/features/contacts/contact.router.ts`
- `server/features/router.ts`
- `layers/platform/server/lib/api/permissions.ts`
- `.claude/rules/server/procedure.md`
- `db/seed/dev.sql`

## Hints
- Register your router in `server/features/router.ts`, or the contract implementation exists but nothing serves it.
- A new permission string grants nothing by itself. Roles keep their permissions in a column; read the rule on how existing roles get new ones, and how the seeded `Udda admin` role differs from a limited role.
- Roles reach the app through Zitadel and the `user_role` table. Skim the README for the dev logins, and for the 403 a fresh Zitadel user gets on first login: it names the fix, so don't reinvent it.
- Domain errors, not `createError`: the not-found error from your use cases already maps to a response.

## Done when
- [ ] `server/features/<feature>/<feature>.router.ts` implements every todo contract procedure, each with `requirePermissions`, and is mounted in `server/features/router.ts`.
- [ ] A migration (`pnpm db:generate`, then edit it) adds your permissions to the roles that should have them; `pnpm cli:dev migrate` applies it.
- [ ] You signed in through Zitadel and called a todo procedure with allowed and forbidden permissions, and saw the 403 for the forbidden one.
- [ ] A test you wrote proves a user without `todo.create` gets 403 on create (an e2e case with a limited user, or an integration test on the middleware). Run it with `pnpm test:e2e` or `pnpm test:integration`.

## Further reading
- [oRPC: middleware](https://orpc.dev/docs/middleware)
- [Zitadel: roles](https://zitadel.com/docs/guides/manage/console/roles)
- [Zitadel: retrieve user roles](https://zitadel.com/docs/guides/integrate/retrieve-user-roles)
- [OpenID Connect: how it works](https://openid.net/developers/how-connect-works/)
