---
title: Create a todo in the browser
track: core
order: 3
depends: [2]
---

## Goal
Finish the use case where a user meets it: a todo page, reached from the navigation, with a form that creates a todo. The page calls your API through `$api`, the client typed from the contract, so a change in the contract shows up as a type error here. Writes are Pinia Colada mutations. Every string goes through i18n in English and Dutch, and the create button only shows to users who may create. After this quest one use case works from the table to the browser, before you start the next.

## Look at
- `app/pages/contacts/index.vue`
- `app/features/contacts/contact.mutations.ts`
- `app/features/contacts/components/ContactFormModal.vue`
- `app/features/contacts/contactForm.ts`
- `app/features/contacts/tests/contactForm.unit.test.ts`
- `i18n/locales/en.json`
- `layers/ui/app/components/AppNavigation.vue`
- `test/e2e/ssr.e2e.test.ts`
- `.claude/rules/app/data-fetching.md`
- `.claude/rules/app/pages-components.md`

## Hints
- Nothing lists todos yet, so confirm a successful create with a toast. The next quest makes the todo visible.
- Validate the form with the contract's schema, so the browser and the API refuse the same input. `app/` imports nothing from `server/`, so add an `export { … }` for it in `shared/app.contract.ts`. Types need no export: name them from `ContractInputs` and `ContractOutputs`, as `app/features/contacts/contact.types.ts` does.
- The navigation entry and its label live in the UI layer, which has its own locale files.
- Add each key to `en.json` and `nl.json`. A missing one shows up as a raw key.
- Actions stay disabled until hydration. The pages rule says what happens to a click before that.

## Done when
- [ ] The page uses `session-auth` and has a navigation entry.
- [ ] In `pnpm dev` you created a todo and saw a success toast, and invalid input showed an error in the form.
- [ ] A unit test covers how the form's values become the API input, such as an empty optional field becoming `null`; `pnpm test:unit` passes.
- [ ] An e2e test you wrote in `test/e2e/` shows that the server-rendered page has the create button for the admin and not for your limited user; `pnpm test:e2e` passes.
- [ ] Both locale files contain every new key.
- [ ] `pnpm lint` and `pnpm typecheck` pass.

## Further reading
- [Pinia Colada: mutations](https://pinia-colada.esm.dev/guide/mutations.html)
- [Nuxt UI: NavigationMenu](https://ui.nuxt.com/docs/components/navigation-menu)
- [Nuxt i18n: usage](https://i18n.nuxtjs.org/docs/getting-started/usage)
