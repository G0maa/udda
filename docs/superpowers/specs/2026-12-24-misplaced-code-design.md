# Misplaced code

Issue #39 (from #3). Status: draft, choices picked on 2026-12-24, waiting for approval. Builds on `2026-12-24-feature-root-files-design.md` (#40).

## Intent

A few pieces of code sit where their users don't expect them: contact types re-exported by hand in a shared file, five operations in one contract, a browser module under `server/`, and shared code inside a slice. Each breaks a rule the repo already teaches. Move them, and add a lint rule so `app/` can't start reaching into `server/` again.

## Goals

- `app/` gets everything about the API from `shared/app.contract.ts`. Adding an operation needs no type export there.
- Every operation has its own `.contract.ts`, also in `layers/notifications`.
- No file under `app/` imports from a `server/` folder, and lint enforces it.

## Non-goals

- The contact write path (#41), domain events (#42), reordering the `full-stack-feature` skill (#37).
- Use cases that query the database directly, including `create-notification`.
- Any change to the API, the database, event names or job names.

## The issue against `main` at 8843d29

| Item in #39 | Status |
|---|---|
| Contact type re-exports in `shared/app.contract.ts` | Valid. Three server test files use them too. |
| Notifications contract | Valid. The uuid already moved to `shared/notification.schemas.ts`. |
| Mime types | Valid |
| `create-notification` | Valid. The `create-user-notifications` integration test imports it across slices too. |
| Lint rule, except `*.uuid` | Valid, but the exception is outdated: #40 moved the features' brands into `<entity>.schemas.ts`. |
| `repository.md` on the inbox | Valid. The inbox imports `insertContact`. |
| Layout docs | Valid. `procedure.md` also names the mime exception. |

## Approaches

**What `app/` may import from `server/`**

- **Nothing (picked).** One way in, `shared/app.contract.ts`. Nuxt's docs also advise keeping shared types out of `server/`, even for `import type`. This replaces the #40 spec's note that the rule would allow `*.schemas`.
- `*.schemas` allowed. Nothing needs it, and it gives `app/` a second way in.

**Where `app/` names its types**

- **`app/features/<feature>/<entity>.types.ts` (picked).** Beside the feature's queries and mutations.
- `ContractOutputs['contacts']['get']` at each use. No extra file, but harder to read and repeated across five files.
- Nuxt's auto-imported `shared/types/`. Common in Nuxt, but every feature would edit a shared folder again.

**The name of `create-notification.use-case.ts` at the root**

- **`create-notification.ts` (picked).** `.use-case.ts` is for a function that triggers call; only other use cases call this one. `file-presigner.ts` is a similar root file.
- The full name. Easier to find, but it looks like a misplaced slice.

## Design

### Contract types

`shared/app.contract.ts` drops the four type re-exports and adds:

```ts
export type ContractInputs = InferContractRouterInputs<Contract>
export type ContractOutputs = InferContractRouterOutputs<Contract>
```

Both helpers come from `@orpc/contract` 1.16.2, already installed. Version 2 renames them to `InferRouterContractInputs` / `Outputs` and keeps deprecated aliases.

`app/features/contacts/contact.types.ts` keeps today's names:

```ts
import type { ContractInputs, ContractOutputs } from '#shared/app.contract'

export type ContactCreateInput = ContractInputs['contacts']['create']
export type ContactUpdateInput = ContractInputs['contacts']['update']
export type ContactDetailDto = ContractOutputs['contacts']['get']
export type ContactIndexItemDto = ContractOutputs['contacts']['list']['items'][number]
```

- `ContactUpdateInput` now includes `uuid`, so `& { uuid: string }` goes away in `contact.mutations.ts` and `contactForm.ts`.
- `contactForm.unit.test.ts` drops both brand imports and casts to `ContactDetailDto['uuid']`, `NonNullable<ContactDetailDto['file']>['uuid']` and the same for `avatar`.
- `create-contact.e2e.test.ts`, `update-contact.e2e.test.ts` and `contact-search-e2e-setup.ts` use `ContractOutputs` from `#shared/app.contract`, since slices don't import each other.
- Delete `ContactCreateInput` and `ContactUpdateInput` from their slice contracts: nothing uses them any more. `ContactDetailDto` and `ContactIndexItemDto` stay there for the server code.
- A zod schema that a form validates with still gets an explicit `export { … }` in `shared/app.contract.ts`. There is none today.

### Notifications contract

One contract per slice in `layers/notifications/server/use-cases/<slice>/<slice>.contract.ts`:

| Key in the map | Slice | Export |
|---|---|---|
| `list` | `view-my-notifications` | `viewMyNotificationsContract` |
| `unreadCount` | `view-unread-count` | `viewUnreadCountContract` |
| `markAsRead` | `mark-notification-as-read` | `markNotificationAsReadContract` |
| `markAllAsRead` | `mark-all-notifications-as-read` | `markAllNotificationsAsReadContract` |
| `sendTest` | `send-test-notification` | `sendTestNotificationContract` |

- `NotificationSchema` and `NotificationDto` move to `view-my-notifications.contract.ts`, their only user.
- `NOTIFICATION_PERMISSIONS` moves to `layers/notifications/shared/notifications.permissions.ts`. The five procedures, the layer's server plugin and `shared/app.permissions.ts` import it from there.
- `shared/notifications.contract.ts` keeps only the map, with the same keys in the same order. It imports the slices' contracts, as `<entity>.contract.ts` does in the app.

### Mime types

`layers/platform/server/lib/files/mime-type.ts` moves to `layers/platform/shared/mime-type.ts`, beside `user.uuid.ts`, and its test to `layers/platform/shared/tests/`. It does not go in `shared/utils/`, which Nuxt auto-imports. The app imports `@udda/platform/shared/mime-type`; `keys.ts` inside the layer uses a relative path.

### create-notification

- `create-notification.use-case.ts` becomes `layers/notifications/server/create-notification.ts`, and its integration test moves to `layers/notifications/server/tests/`. The slice folder goes away.
- Importers to change: `send-test-notification.use-case.ts`, the app's `process-inbound-event.use-case.ts`, `notifications-test-setup.ts` and the `create-user-notifications` integration test.

### Lint

In `eslint.config.mjs`:

- Remove the mime-type path from `clientSafeImports`; `@udda/*/shared/` already covers the new one.
- Add a block for `app/**/*.{ts,vue}` and `layers/*/app/**/*.{ts,vue}` with a `no-restricted-imports` pattern on the regex `(^|/)server/`. Its message points to `shared/app.contract.ts` and a layer's `shared/`.

It covers `import type`, re-exports and tests, on alias, relative and package paths. It does not catch a dynamic `import()`; accepted.

### Docs

- `.claude/CLAUDE.md`: the `shared/` row (inferred input and output types, plus schemas that forms validate with) and the `app/` row (`<entity>.types.ts`).
- `.claude/rules/server/procedure.md`: the allowed imports without the mime path; the paragraph on re-exporting "one by one"; the layer's permissions file. The harness test limits a rule to 120 lines.
- `.claude/rules/app/data-fetching.md`: `app/` imports nothing from `server/`, and names its types in `<entity>.types.ts`. Add `app/**/*.types.ts` to its `paths`.
- `.claude/rules/server/repository.md`: `insertContact` is shared by `create-contact` and `process-inbound-event`.
- `.claude/skills/full-stack-feature/SKILL.md`: add `<entity>.types.ts` to step 9. Leave the order to #37.
- `docs/onboarding/quests/03-create-page.md`: the form's schema gets an `export { … }` in `shared/app.contract.ts`; types come from `ContractInputs` and `ContractOutputs`.

Earlier specs stay as they are.

## Verification

Tried in a scratch clone with all code moves applied: lint, typecheck, build and the 164 unit tests pass, and the OpenAPI document is identical. No Drizzle or pg-boss code is in the browser bundle. The lint rule rejects an alias, a relative and a layer import from `server/`, and allows `#shared/app.contract`. The clone used shorter names in `contact.types.ts` and kept the two unused slice types. The docs changes, integration, e2e and full-stack were not tried.

For the real change:

- `pnpm lint`, `pnpm typecheck`, `pnpm test:unit` and `pnpm build` pass locally. Integration, e2e and full-stack run in CI on the PR.
- The OpenAPI document is identical before and after, and `pnpm db:generate` produces no migration.
- `node scripts/prove-outside-layer.mjs both` gives no failures beyond the known ones in #33, since a platform file moves.
- Once, by hand: an `app/` file that imports a type from `server/features/**` fails lint.
- `git grep` finds the old paths only in earlier specs and plans.

## Left to the builder

One PR. Suggested commits: mime types, notifications contract and permissions, `create-notification`, contract types with the lint rule, docs. The lint rule comes after the mime move, because `useFileUpload.ts` fails it until then.
