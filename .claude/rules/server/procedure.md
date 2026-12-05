---
paths:
  - 'shared/contract/**/*.ts'
  - 'server/features/**/*.router.ts'
  - 'server/features/**/*.procedure.ts'
  - 'server/features/router.ts'
  - 'layers/*/server/router.ts'
  - 'layers/*/server/**/*.procedure.ts'
---

# API procedures (oRPC)

The API is contract-first oRPC. The contract in `shared/contract/` is the single source of truth:
the server implements it, the typed client (`$api`) calls it, and `/api/spec.json` (OpenAPI for
mobile clients) is generated from it.

## Define the contract first, with zod in and zod out

```ts
// RIGHT — shared/contract/contact.ts
create: oc
  .route({ method: 'POST', path: '/v1/contacts', successStatus: 201, tags: ['contact'], summary: 'Create a contact' })
  .input(ContactCreateSchema)
  .output(z.object({ uuid: z.uuid() })),
```

Why: the output schema is what mobile clients and the OpenAPI document see. A procedure without
`.output` leaks whatever the use case returns. Add the feature's contract to `shared/contract/index.ts`.

## One procedure per slice, the handler is one call to a use case

```ts
// WRONG — the router holds the handlers (as contact.router.ts did before the slices)
create: authed.contacts.create.use(requirePermissions('contact.create'))
  .handler(({ input, context }) => createContact(useDrizzle(), input, context.user.uuid)),

// RIGHT — server/features/contacts/use-cases/create-contact/create-contact.procedure.ts
export const createContactProcedure = authed.contacts.create.use(requirePermissions('contact.create'))
  .handler(({ input, context }) => createContact(useDrizzle(), input, context.user.uuid))
```

Why: the use case is the unit the tests call and the inbox reuses (`createContactInTx`); the
procedure only maps transport to it: input, the user, the database. It never queries or decides.

## The router is a map of procedures

```ts
// RIGHT — server/features/contacts/contact.router.ts
export const contactRouter = {
  list: viewContactIndexProcedure,
  create: createContactProcedure,
  export: requestContactExportProcedure,
}
```

Why: the router holds no logic, so adding an endpoint is one slice plus one line here.

## Check a permission on every procedure

Every procedure built on `authed` carries `.use(requirePermissions('<entity>.<action>'))`, even
reads. The one exception is `me.get`: every signed-in user reads their own profile. Permission names are `<entity>.<action>` strings (`contact.read`, `contact.export`); the
layer variant takes them from a constant (`NOTIFICATION_PERMISSIONS.readOwn`). A new permission
also needs granting to existing roles (the `role.permissions` column) or nobody can call it.

Why: `authed` only proves who the caller is. Without the middleware any signed-in user can call it.

## Throw domain errors, not `createError`

```ts
// WRONG
throw createError({ statusCode: 404, message: 'Contact not found' })

// RIGHT — server/features/contacts/contact.errors.ts
export class ContactNotFoundError extends NotFoundApiError {
  readonly code = 'contact_not_found'
  readonly meta = undefined

  constructor(uuid: string) {
    super(`Contact with uuid ${uuid} not found`)
  }
}
```

Why: the API handler encodes `ApiError` subclasses (`layers/platform/server/lib/errors.ts`) as
the JSON:API error body (`{ errors: [{ status, code, detail, meta }] }`) that clients switch on.
`createError` skips that encoder and loses the `code`.

## Register the router

Feature routers (`<entity>.router.ts`, a map of `.procedure.ts` slices) are plain objects merged in `server/features/router.ts`. A layer exports its own
router (`layers/notifications/server/router.ts`) and the app mounts it there too.
