# Contact writes

Issue #41 (from #3). Status: approved on 2026-12-24. Builds on `2026-12-24-misplaced-code-design.md` (#39).

## Intent

A contact write passes through more steps than it needs. The update input is extended twice and then taken apart again, a mapper copies eight of ten fields by hand, and two type aliases repeat what the table already says. Contacts is the reference feature, so every new feature copies this. Remove those steps, and add tests for the one thing the mapper's types gave no protection against: an input field that is never stored.

## Goals

- Create and update have the same form: `(db, input, actorUuid)`, with one schema per operation.
- A write spreads the input and names only the fields it converts.
- Row types come straight from the table.
- A test fails when an input field isn't stored.
- The onboarding quests still make players write every kind of test: unit, integration, e2e and full-stack.

## Non-goals

- Domain events (#42), reordering the `full-stack-feature` skill (#37), and other use cases that query the database directly.
- Any change to the API's routes or fields, the database, event names or job names.
- Merging contract files: each operation keeps its own.

## The issue against `main` at 3754d80

Every item is still valid. The issue missed:

- `contact.collector.ts`, the detail slice's repository and mapper, and five test files also use `ContactRow` or `ContactValues`.
- `procedure.md` shows the old `ContactUpdateSchema`.
- The layout table in `AGENTS.md` lists mappers among the shared root files.

## Approaches

**Where the discount conversion lives**

- **`contact.repository.ts` (picked).** It describes how a column is stored, and create, update and detail already import that file.
- `contact.mappers.ts`. It would no longer hold a mapper.
- A new `contact.discount.ts` or `contact.helpers.ts`. A new file for one constant and one function.
- `contact.schemas.ts`. It is bundled for the browser, which has no use for the storage format.

**How to prove that every field is stored**

- **An integration test per slice, with one shared typed fixture (picked).** It covers the schema, the use case and the column together. `tests.md` puts a use case's test in its slice.
- Comparing the schema's keys with the table's columns. Cheaper, but it misses a use case that drops a field.
- One test at the feature root for both operations. It would import two slices.

**Row types**

- **`typeof contact.$inferSelect` and `$inferInsert` at each use (picked).** `FileRow` goes too, so the rule has no exception.
- Aliases. Shorter to read, but `ContactValues` was a second list of the columns to maintain.

## Design

### Update input

`update-contact.contract.ts`:

```ts
export const ContactUpdateSchema = ContactInputSchema.extend({ uuid: ContactUuid, isActive: z.boolean() })
```

The contract uses it as is, and the procedure passes `input` on. The use case becomes `updateContact(db, input, actorUuid)` and splits off `uuid`, because it is the `where`:

```ts
const { uuid, ...values } = input
await updateContactRow(tx, uuid, { ...values, discount: toDiscountAmount(input.discount) })
```

### Writes

- `createContact` calls `insertContact(tx, { ...input, discount: toDiscountAmount(input.discount) })`.
- `insertContact` takes `typeof contact.$inferInsert`.
- `updateContactRow` takes `uuid` and `Partial<typeof contact.$inferInsert>`.
- `DISCOUNT_PRECISION` and `toDiscountAmount()` move to `contact.repository.ts`.
- `contact.mappers.ts` and its unit test are deleted. The storage tests cover the conversion.
- `ContactRow`, `ContactValues` and `FileRow` are deleted.

### Email

`shared/value-objects/email.ts` exports `EmailSchema = z.email().toLowerCase()`, beside `PhoneSchema`. `ContactInputSchema` and `PartnerContactCreatedSchema` both use it, and `process-inbound-event` drops its own lowercasing. It has a small unit test, as `PhoneSchema` does.

`ContactDetailSchema` is built from the input's fields, so it sets `email: z.email().nullable()` itself, as it already does for `phone`. A response returns what is stored.

### Mappers

A mapper stays where the result has a different shape from its source. `view-contact-detail.mapper.ts` does: it combines a contact with two files, one of them presigned, and turns the stored discount back into money. A function that only copies fields is not worth a mapper: spread the input, or select the columns in the repository.

### Storage tests

- `server/features/contacts/tests/contact-fixtures.ts` returns an input with a value for every field. Its type makes every field of `ContactInputSchema` required and not null.
- `create-contact.integration.test.ts` (new) and `update-contact.integration.test.ts` each call their use case with it, then compare the stored row with the whole input. The discount is compared as the converted amount.
- The update test starts from an empty contact and sets `isActive: false`, which is not the default.

A new contract field then fails typecheck until the fixture has it, and fails both tests until a column stores it.

### Docs

| File | Change |
|---|---|
| `comments.md`, `use-case.md` | Examples use the spread instead of `requestToContactRow`; `use-case.md` also gets the mapper rule above |
| `repository.md` | Examples use the table's types; "Return typed rows" says to use them directly, without an alias |
| `procedure.md` | `ContactUpdateSchema` includes `uuid` |
| `full-stack-feature` skill | Steps 3 and 4 drop the row aliases and `requestTo<Entity>Row`; a mapper lives in its slice |
| `AGENTS.md` | Layout table: no mappers among the root files |
| Quest 02 | Remove `contact.mappers.ts` from "Look at" and the mapper unit test from "Done when"; the e2e item checks that the stored row holds every field sent |
| Quest 01 | "Done when" asks for at least one optional column, so quest 03 has a value to convert |
| Quest 03 | New "Done when" item: a unit test covers how the form's values become the API input, such as an empty optional field becoming `null`, and `pnpm test:unit` passes. "Look at" adds `app/features/contacts/tests/contactForm.unit.test.ts` |
| Quest 05 | The mapper item becomes conditional: if the response has a different shape from the row, a mapper builds it and a unit test covers it |

### Tests the quests require

Removing the mapper items would leave no quest that always asks for a unit test, so quest 03 takes that over. Every kind is then required in the core track, whichever side quests a player picks:

| Kind | Core quests |
|---|---|
| Unit | 03; 05 when the response needs a mapper |
| Integration | 01, 04, 05, 06, 08 |
| e2e | 02 to 07 |
| Full-stack | 09 |

## Behaviour changes

- **Emails:** stored values stay the same. The rule moves from the write to the schema, so code that calls `createContact` or `insertContact` without parsing its input no longer gets lowercasing. Both current callers parse. `toLowerCase()` also replaces `toLocaleLowerCase()`, whose result depends on the server's locale.
- **Nothing else changes** for API clients or partners.

## Verification

Tried in a scratch clone:

- The generated OpenAPI document is byte-identical.
- Typecheck passes, as do the 24 contact, file and inbound integration tests.
- The unit suite passes, apart from quest 02 naming the deleted file and the misplaced probe file.
- An input field without a column fails both storage tests, and a field dropped by the update use case fails the update test.

Still to run: the e2e and full-stack suites, in CI on the PR.
