# Comments

Write few comments. Prefer names, small functions and named constants over a comment that says
what the code does.

- **Why, never what.** A comment records what a reader cannot derive from the file: an external
  constraint, a measurement, a test hook, a library quirk.

  ```ts
  // WRONG
  // insert the contact and return its uuid
  const uuid = await insertContact(tx, toContactValues(input))

  // RIGHT — server/features/contacts/contact.repository.ts
  /**
   * The contact columns are `timestamp(3) without time zone` holding UTC. `now()` would be cast with the session's
   * TimeZone (the pool does not set one), so writes use the UTC wall time explicitly.
   */
  const utcNow = sql`(now() at time zone 'utc')`
  ```

- **Short.** One line where it fits: `/** … */` on an exported symbol, `// …` inline. A short
  block only for a genuinely non-obvious constraint (an engine rule, a library quirk).
- **No JSDoc tags.** No `@param`, `@returns`, `@example`: the signature is the documentation.
- **No narration.** No section headers, no "now we…", no comment restating a function's name.
- **Before writing one, try:** a better name, a smaller function, a named constant.
- **Existing comments:** leave them unless they are wrong or the code around them is rewritten.
