---
name: resolve-npm-vulnerabilities
description: Resolve pnpm audit vulnerabilities in this app and its layers. Use when auditing dependencies, after a security advisory, or when `pnpm audit` reports problems.
---

# Resolve pnpm vulnerabilities

## Workflow

Do **not** run `pnpm audit` before starting: run the resolver first and audit afterwards to
confirm. Reading the advisory list up front costs a lot of context and changes nothing about the
first two steps.

1. Run the resolver:

   ```bash
   bash .claude/skills/resolve-npm-vulnerabilities/scripts/fix-npm-vulnerabilities.sh
   ```

   It runs `pnpm audit --fix update`, then `pnpm audit --fix override`, each followed by
   `pnpm install`, then lint, typecheck, unit tests and a build.

2. Fix any lint, type or build errors caused by the updates. A major bump is the usual cause;
   read that package's changelog rather than guessing at the new API.

3. Review every entry the second pass added to `overrides:` in `pnpm-workspace.yaml`. An override
   pins a **transitive** dependency nobody declared: a claim that the pinned version works with
   whatever depends on it. Keep only the ones the audit needed, with a comment naming the advisory
   each one closes, so it can be dropped once the parent catches up. The existing entries
   pin auto-installed peers to the versions the app uses; leave them.

4. Confirm and record the residue:

   ```bash
   pnpm audit --audit-level=critical
   pnpm audit
   ```

   State anything left at high or below in the commit message, not silently.

## This repo's constraints

- **Versions are pinned exactly** (`pnpm add -E`) and must be **at least two weeks old**
  (`npm view <pkg> time`). If the only patched version is younger, say so and ask before taking it.
  `minimumReleaseAge: 20160` in `pnpm-workspace.yaml` enforces this on every resolution. The fix
  passes add `minimumReleaseAgeExclude` entries for the patched versions: delete every entry, then
  `pnpm install`; only a version the install then rejects needs one (and the user's yes).
- The layers are workspace packages (`layers/*`): a dependency a layer imports belongs in that
  layer's `package.json`.
- Commit `pnpm-lock.yaml` and `pnpm-workspace.yaml` with the manifest changes.
- For a dependency that the e2e or full-stack suite exercises (oRPC, Drizzle, pg-boss, NATS,
  Typesense, Nuxt itself), also run `pnpm test:integration` and `pnpm test:e2e`.

## When not to use this

A single known advisory with a known fix is faster to bump by hand (`pnpm add -E <pkg>@<version>`).
This skill is for a full sweep.
