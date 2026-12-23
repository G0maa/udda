---
title: Update a todo
track: core
order: 6
depends: [5]
---

## Goal
Let users change a todo and mark it as done. This is the second slice that has to find one todo and report that it is missing, and slices never import each other. What both need moves to the feature root now, when a second caller exists, and not earlier. An update is also a write that may match no row, so the repository has to say whether it changed anything.

## Look at
- `server/features/contacts/use-cases/update-contact/`
- `server/features/contacts/contact.repository.ts`
- `app/features/contacts/components/ContactFormModal.vue`
- `.claude/rules/server/repository.md`
- `.claude/rules/server/use-case.md`

## Hints
- Move only what detail and update both use. A query with one caller stays in its slice.
- Update probably accepts the same fields as create. Its contract can't import from the create slice, so where does the shared input schema go now?
- What would an update without the "not deleted" condition do to a deleted todo?
- Why does `updated_at` change when your update doesn't set it?
- The owner is still not part of the input. Which todos may the signed-in user change, given the choice you made for the list?
- The done state belongs to this quest. Decide whether it is one more field in the form or an action of its own in the list.

## Done when
- [ ] The operation is in the contract and router, and answers 204 with no output.
- [ ] An integration test shows that a soft-deleted todo can't be updated; `pnpm test:integration` passes.
- [ ] The slice's e2e test covers a successful update, a 404 for an unknown id, someone else's todo, and a 403 as your limited user; `pnpm test:e2e` passes.
- [ ] In `pnpm dev` the create form also edits, you can mark a todo as done, and list and detail both show the change without a reload.
- [ ] No slice imports from another slice.

## Further reading
- [Drizzle: update](https://orm.drizzle.team/docs/update)
- [Pinia Colada: mutations](https://pinia-colada.esm.dev/guide/mutations.html)
