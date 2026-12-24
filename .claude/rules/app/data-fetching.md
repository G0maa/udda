---
paths:
  - 'app/**/*.queries.ts'
  - 'app/**/*.mutations.ts'
  - 'app/**/*.types.ts'
  - 'app/composables/**/*.ts'
  - 'app/plugins/**/*.ts'
  - 'colada.options.ts'
  - 'layers/*/app/composables/**/*.ts'
  - 'layers/*/app/plugins/**/*.ts'
---

# Data fetching (Pinia Colada + the oRPC client)

Every API call goes through `$api`, the typed oRPC client from `useNuxtApp()`. It works during
SSR (Nitro calls the handler in-process) and in the browser. Reads are Pinia Colada queries,
writes are mutations, one `<feature>.queries.ts` and `<feature>.mutations.ts` per feature.

## Reads: `useQuery` with a feature-rooted key

```ts
// RIGHT — app/features/contacts/contact.queries.ts
export function useContactDetail(uuid: Ref<string | null>) {
  const { $api } = useNuxtApp()
  return useQuery({
    key: () => ['contacts', 'detail', uuid.value],
    query: () => $api.contacts.get({ uuid: uuid.value! }),
    enabled: () => uuid.value !== null,
  })
}
```

Keys are `['<feature>', 'list' | 'detail', params]`. Why: a mutation invalidates the whole feature
with one key, and two components asking for the same detail share one request.

## Writes: invalidate the feature root on success

```ts
// RIGHT — app/features/contacts/contact.mutations.ts
return useMutation({
  mutation: run,
  onSuccess: () => queryCache.invalidateQueries({ key: ['contacts'] }),
})
```

A list that reads Typesense lags about 3 s behind a write, so a refetch right after a create can
miss the new row. Do not paper over it with optimistic inserts unless the feature needs them.

## A failing server-side query fails the whole page

```vue
<!-- WRONG — a viewer without the permission gets a 403 page instead of the contacts list -->
<NotificationCenter v-if="me.data.value != null" … />

<!-- RIGHT — app/layouts/dashboard.vue -->
<NotificationCenter v-if="isCookieRoute && canReadNotifications && me.data.value != null" … />
```

Why: Pinia Colada rethrows query errors during SSR (`ssrCatchError: false`), and Nuxt turns that
into an error page. Gate optional widgets with `useCan(...)` before they query.

## Types come from the contract, never from `server/`

```ts
// WRONG — reaches into a slice, and lint rejects it
import type { ContactDetailDto } from '~~/server/features/contacts/use-cases/view-contact-detail/view-contact-detail.contract'

// RIGHT — app/features/contacts/contact.types.ts
import type { ContractInputs, ContractOutputs } from '#shared/app.contract'

export type ContactCreateInput = ContractInputs['contacts']['create']
export type ContactDetailDto = ContractOutputs['contacts']['get']
```

Each feature names its types once in `<entity>.types.ts`. Why: `app/` follows the contract, not where a
slice keeps its files.

## Never `$fetch('/api/…')` by hand

```ts
// WRONG — untyped, skips the contract, and SSR makes a real HTTP request
const contacts = await $fetch('/api/v1/contacts')
```

`$api` is typed from `shared/app.contract.ts`, and its errors are parsed into the JSON:API shape.

## Composables stay flat

Only files directly in `app/composables/` are auto-imported. Feature code lives in
`app/features/<feature>/` and is imported explicitly. Defaults (`staleTime` 5 s, no refetch on
focus) are in `colada.options.ts`; override per query, not globally.
