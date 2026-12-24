---
paths:
  - '**/*.contract.ts'
  - '**/*.schemas.ts'
  - 'shared/schemas/*.schema.ts'
  - 'server/features/**/*.registry.ts'
  - 'server/features/**/*.procedure.ts'
  - 'server/features/app.router.ts'
  - 'layers/*/server/*.registry.ts'
  - 'layers/*/server/**/*.procedure.ts'
---

# API procedures (oRPC)

The API is contract-first oRPC. The contract (per feature: `<entity>.contract.ts` and one `use-cases/<verb>-<entity>/<verb>-<entity>.contract.ts` per operation, aggregated in `shared/app.contract.ts`) is the single source of truth:
the server implements it, the typed client (`$api`) calls it, and `/api/spec.json` (OpenAPI for
mobile clients) is generated from it.

## Define the contract first, with zod in and zod out

```ts
// RIGHT — server/features/contacts/use-cases/create-contact/create-contact.contract.ts
export const createContactContract = oc
  .route({ method: 'POST', path: '/v1/contacts', successStatus: 201, tags: ['contact'], summary: 'Create a contact' })
  .input(ContactInputSchema)
  .output(z.object({ uuid: ContactUuid }))
```

Why: the output schema is what mobile clients and the OpenAPI document see. A procedure without
`.output` leaks whatever the use case returns. An id is its entity's brand (`ContactUuid`, from `contact.schemas.ts`), not `z.uuid()`, so the procedure hands the use case a typed id. Add the feature's contract to `shared/app.contract.ts`, and a new operation's contract to `<entity>.contract.ts` (the map mirroring the router in `<feature>.registry.ts`). Contract and schema files are bundled for the browser, so an ESLint rule (`no-restricted-imports` in `eslint.config.mjs`) allows them only zod, `@orpc/contract`, `#shared`, a layer's `shared/` and other contract and schema files.

## A schema lives in the contract that owns it

```ts
// WRONG — server/features/contacts/contact.schemas.ts: a schema only one operation uses
export const ContactUpdateSchema = ContactInputSchema.extend({ uuid: ContactUuid, isActive: z.boolean() })

// RIGHT — server/features/contacts/use-cases/update-contact/update-contact.contract.ts
export const ContactUpdateSchema = ContactInputSchema.extend({ uuid: ContactUuid, isActive: z.boolean() })
```

Why: the slice then holds its whole input and output. `<entity>.schemas.ts` holds the entity's brand, plus only
the schemas that several slices, a feature-root file or another feature use (`ContactInputSchema`, `FileSchema`).
`app/` reads the API only through `shared/app.contract.ts`. Its types come from the inferred `ContractInputs` and
`ContractOutputs`, so an operation adds no type export there; a schema that a form validates with gets an `export { … }`.

## One procedure per slice, the handler is one call to a use case

```ts
// WRONG — the router holds the handlers
create: authed.contacts.create.use(requirePermissions(PERMISSIONS.CONTACT_CREATE))
  .handler(({ input, context }) => createContact(useDrizzle(), input, context.user.uuid)),

// RIGHT — server/features/contacts/use-cases/create-contact/create-contact.procedure.ts
export const createContactProcedure = authed.contacts.create.use(requirePermissions(PERMISSIONS.CONTACT_CREATE))
  .handler(({ input, context }) => createContact(useDrizzle(), input, context.user.uuid))
```

Why: the use case is the unit the tests call; the
procedure only maps transport to it: input, the user, the database. It never queries or decides.

## The router is a map of procedures

```ts
// RIGHT — server/features/contacts/contacts.registry.ts
export const contactRouter = {
  list: viewContactIndexProcedure,
  create: createContactProcedure,
  export: requestContactExportProcedure,
}
```

Why: the router holds no logic, so adding an endpoint is one slice plus one line here.

## Check a permission on every procedure

Every procedure built on `authed` carries `.use(requirePermissions(PERMISSIONS.<ENTITY>_<ACTION>))`, even
reads. The one exception is `me.get`: every signed-in user reads their own profile. Permission names are `<entity>.<action>` strings (`contact.read`). Add a new one
to `shared/app.permissions.ts`, use the constant, then grant it to roles (the `role.permissions` column) or
nobody can call it. A layer keeps its own constant
(`NOTIFICATION_PERMISSIONS` in `layers/notifications/shared/notifications.permissions.ts`), spread into that file.

Why: `authed` only proves who the caller is. Without the middleware any signed-in user can call it.

## Throw domain errors, not `createError`

```ts
// WRONG
throw createError({ statusCode: 404, message: 'Contact not found' })

// RIGHT — server/features/contacts/contact.errors.ts
export class ContactNotFoundError extends NotFoundApiError {
  readonly code = 'contact_not_found'
  readonly meta = undefined

  constructor(uuid: ContactUuid) {
    super(`Contact with uuid ${uuid} not found`)
  }
}
```

Why: the API handler encodes `ApiError` subclasses (`layers/platform/server/lib/errors.ts`) as
the JSON:API error body (`{ errors: [{ status, code, detail, meta }] }`) that clients switch on.
`createError` skips that encoder and loses the `code`.

## Register the router

A feature's router is the first export of `<feature>.registry.ts`: a plain map of its `.procedure.ts` slices,
merged in `server/features/app.router.ts`. A layer's is in
`layers/notifications/server/notifications.registry.ts`, and the app mounts it there too.
