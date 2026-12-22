---
title: Frontend pages with Pinia Colada
track: core
order: 7
depends: [5]
---

## Goal
Give todos a page: list, create, edit and delete, reached from the navigation. Reads are Pinia Colada queries and writes are mutations, all through the typed `$api` client from the contract. Keys are rooted at the feature name, so one mutation can invalidate everything the feature shows. Every string goes through i18n in English and Dutch, and permission-dependent buttons use `useCan(PERMISSIONS.TODO_CREATE)` and its siblings.

## Look at
- `app/features/contacts/contact.queries.ts`
- `app/pages/contacts/index.vue`
- `i18n/locales/en.json`
- `layers/ui/app/components/AppNavigation.vue`
- `.claude/rules/app/data-fetching.md`

## Hints
- Keys look like `['todos', 'list', params]` and `['todos', 'detail', uuid]`. Decide what each mutation invalidates, and why the feature root is enough.
- Read `.claude/rules/app/pages-components.md` for `definePageMeta`, why actions wait for hydration, and what a failing server-side query does to a page.
- Add each key to `en.json` and `nl.json`. A missing locale shows up as a raw key.
- The navigation entry lives in the UI layer, not in the page.

## Done when
- [ ] `app/features/<feature>/` has queries, mutations and a form component; `app/pages/<feature>/index.vue` uses them with `session-auth`.
- [ ] You created, edited and deleted a todo in the browser (`pnpm dev`) with the page updating after each.
- [ ] A viewer without `todo.create` sees no create button.
- [ ] Both locale files contain every new key, and the nav item appears.
- [ ] A test you wrote covers a piece of the page (for example the list after a create, or the permission-gated button, which needs a server-rendered check in the style of `test/e2e/ssr.e2e.test.ts` because the unit project runs in a node environment); run it with `pnpm test:unit` or `pnpm test:e2e`, and `pnpm lint` and `pnpm typecheck` pass.

## Further reading
- [Pinia Colada: queries](https://pinia-colada.esm.dev/guide/queries.html)
- [Pinia Colada: mutations](https://pinia-colada.esm.dev/guide/mutations.html)
- [Nuxt UI: NavigationMenu](https://ui.nuxt.com/docs/components/navigation-menu)
- [Nuxt i18n: usage](https://i18n.nuxtjs.org/docs/getting-started/usage)
