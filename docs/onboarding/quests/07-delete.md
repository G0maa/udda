---
title: Delete a todo
track: core
order: 7
depends: [6]
---

## Goal
Finish the feature's API with the use case that the other three have been preparing for. A deleted todo stays in the table with its deletion time, so deleting is one more write, and what makes it disappear is a condition in every other query. This quest is where you find out whether you wrote that condition everywhere.

## Look at
- `server/features/contacts/use-cases/delete-contact/`
- `app/features/contacts/components/ContactDeleteModal.vue`
- `.claude/rules/server/repository.md`

## Hints
- Deleting is an update that sets a timestamp. Which clock should set it, the app's or the database's?
- Why should a second delete of the same todo answer 404, and what in your code makes it so?
- Go through list, detail and update, and say which condition hides the row in each.
- Where should the browser go after a delete from the detail page?

## Done when
- [ ] The operation is in the contract and router, and answers 204.
- [ ] The slice's e2e test deletes a todo, then gets a 404 on detail and on a second delete, and no longer finds it in the list.
- [ ] That test also covers someone else's todo and a 403 as your limited user; `pnpm test:e2e` passes.
- [ ] The row is still in the table with its deletion time.
- [ ] In `pnpm dev` a modal asks for confirmation, and the delete button is hidden without `todo.delete`.

## Further reading
- [Drizzle: update](https://orm.drizzle.team/docs/update)
- [Pinia Colada: mutations](https://pinia-colada.esm.dev/guide/mutations.html)
