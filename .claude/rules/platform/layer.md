---
paths:
  - 'layers/platform/**/*'
---

# The platform layer

`layers/platform` (`@udda/platform`) holds the reusable server pieces: auth, the oRPC
handler and errors, Drizzle/pg, pg-boss jobs, the event bus, realtime, files, search, inbox and
outbound publishing, plus `cli/` commands. Every future project starts from it, so it knows
nothing about this app.

## Import nothing from the app

```ts
// WRONG — the layer now only builds inside this repo
import { contact } from '~~/server/db/schema'
import { contactCreated } from '../../../../server/features/contacts/contact.events'

// RIGHT — relative imports inside the layer, package names outside it
import { ForbiddenError } from '../errors'
import { os } from '@orpc/server'
```

Why: the layer is consumed from an outside path (`scripts/prove-outside-layer.mjs` builds a
separate Nuxt app on it). No `app/`, `server/`, `shared/` or `~~/` app paths, and no `#shared`.

## The app plugs in through registries, not imports

```ts
// RIGHT — server/plugins/user-resolver.ts (the app) hands the layer its resolver
export default defineNitroPlugin(() => {
  const pool = usePg()
  const caches = createAuthCaches(pool, useStorage('redis'), Number(useRuntimeConfig().redisDefaultTtl))

  defineUserResolver(createUserResolver(pool, caches))
})
```

The same holds for job handlers (`startJobWorkers(jobHandlers)` in `server/plugins/jobs.ts`), event
subscribers, search collections and runtime config. A new platform capability exposes a
`define…`/`register…` function or takes its dependencies as parameters.

## Request handlers import from `nuxt/server`

```ts
// WRONG — auto-imported h3 v1 helpers
export default defineEventHandler((event) => {
  return { replica: getHeader(event, 'x-replica') }
})

// RIGHT — layers/platform/server/routes/healthz.get.ts
import { defineEventHandler, useRuntimeConfig } from 'nuxt/server'

export default defineEventHandler(() => {
  const config = useRuntimeConfig()
  return { status: 'ok', role: parseRole(config.role) }
})
```

Why: a handler written against `nuxt/server`'s `RequestEvent` (`event.req` is a web `Request`,
`event.res.headers` a `Headers`) runs unchanged on Nuxt 5 (Nitro 3, h3 2), and `nuxt/server`'s
session and validation helpers throw `NUXT_E8012` when given an h3 event. Import
`defineEventHandler` from `nuxt/server` too: the auto-imported one is still h3's. Nitro plugins
stay on auto-imported `defineNitroPlugin`.

## Auto-imported utils, explicitly imported lib

Small accessors the app calls everywhere (`usePg`, `enqueue`, `requireUser`)
live in `layers/platform/server/utils/` and are auto-imported by Nitro. Library code lives in
`layers/platform/server/lib/<area>/` and is imported explicitly, so job contracts and the CLI (bundled without Nuxt) can use it.

## Optional peers stay out of auto-imports

`typesense` and `@nats-io/*` are optional peers. Code that imports them lives in `lib/` and is
imported explicitly (`layers/platform/server/lib/search/use-search-client.ts`,
`layers/platform/server/lib/broker.ts`); the CLI takes them as steps
(`layers/platform/cli/search.step.ts`, `layers/platform/cli/outbound.step.ts`), and the app
registers their shutdown (`server/plugins/nats.ts`). Anything in `layers/platform/server/utils/`,
`layers/platform/server/plugins/` or imported by `layers/platform/cli/migrate.command.ts` is
typechecked and bundled in every app.

## Declare what you import

The layer is a package: a dependency it imports goes in `layers/platform/package.json`, pinned
like the root.

## Tests in `tests/` beside the code

A new piece gets a `*.unit.test.ts` (pure) or `*.integration.test.ts` (real Postgres, Redis, S3,
NATS or Typesense) in the folder's `tests/`, like `layers/platform/server/lib/search/tests/search.integration.test.ts`.
