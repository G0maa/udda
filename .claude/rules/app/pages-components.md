---
paths:
  - 'app/pages/**/*.vue'
  - 'app/features/**/*.vue'
  - 'app/layouts/**/*.vue'
  - 'layers/ui/**/*.vue'
  - 'layers/*/app/components/**/*.vue'
---

# Pages and components (Nuxt UI, SSR)

Pages render on the server for the cookie session (`/spa/**` is the client-only bearer variant).
UI is Nuxt UI 4 with its default theme; feature components live in
`app/features/<feature>/components/`.

## Declare layout, title and auth in `definePageMeta`

```ts
// RIGHT — app/pages/contacts/index.vue
definePageMeta({ layout: 'dashboard', title: 'contacts.title', middleware: ['session-auth'] })
```

`title` is an i18n key. Why: the dashboard layout renders it, and `session-auth` sends anonymous
visitors to the Zitadel login with `returnTo` before any query runs.

## Every string through `t()`, in both locales

```vue
<!-- WRONG -->
<UButton label="New contact" />

<!-- RIGHT -->
<UButton :label="t('contacts.actions.new')" />
```

Add each key to `i18n/locales/en.json` **and** `i18n/locales/nl.json` (a layer's strings go in
its own `i18n/locales/`).

## Actions stay disabled until hydration

```ts
// RIGHT — app/pages/contacts/index.vue
const hydrated = useHydrated()
const canCreate = useCan(PERMISSIONS.CONTACT_CREATE)
```

```vue
<UButton :disabled="!hydrated" … />
```

Why: server-rendered buttons are visible before Vue attaches handlers; a click then does nothing
and is lost. `useHydrated()` flips once the client takes over.

## Show permission-dependent UI with `useCan`

`useCan(PERMISSIONS.<ENTITY>_<ACTION>)` (`app/composables/useCan.ts`) reads the user's permissions. It hides
UI only; the API enforces permissions itself.

## Id-generating components and async boundaries

A Reka/Nuxt UI component that generates ids (popover, dropdown, tooltip) rendered under a
component that awaits a server prefetch can hydrate with mismatched ids: the server and client
generate them in a different order, and `aria-labelledby` points at nothing (the notifications
popover, `ssr-checks (d)` in `test/fullstack/`, still open). Wrap such a component in
`<ClientOnly>` or keep it outside the async boundary, and check its accessible name after an SSR
load in a test.

## Server-render-safe code

No `window`, `document` or `localStorage` in `<script setup>` top level: use `onMounted` or
`import.meta.client`. A top-level `await` of a query suspends the page; that is intended for data
the page needs (SSR prefetch), not for optional widgets.
