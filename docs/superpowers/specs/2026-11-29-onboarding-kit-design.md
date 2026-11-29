# Onboarding kit: quests for building a feature module by hand

Issue: G0maa/udda#2. Played first by the owner in G0maa/udda#3.

## Intent

Developers getting to know Udda learn it by building a complete `todos` module themselves, guided by
ordered quests that arrive as GitHub issues in their own repo. `contacts` stays in their repo as the
worked example. The quests teach how Udda does things and why; they do not hand over code.

## Goals

- Quests live in Udda as markdown files, versioned with the stack, so a stack change and the quest it
  affects change in the same commit.
- A script turns those files into issues in a player's repo, in order, with their dependencies linked.
- Every quest is self-contained: what to build, where in `contacts` to look, hints, how to know it is
  done, and further reading on the technology it touches.
- Quests cannot silently drift: a test fails when a quest points at a path that no longer exists.

## Non-goals

- No reference solution, no solution branch, no pre-written tests. Quests are open ended; the player
  designs the todo contract, names and tests, and checks their own work against "Done when".
- No grading, CI checks or GitHub Actions in player repos.
- No mobile-client or deployment quests (Udda has no mobile example and no deploy target yet).
- No AI policy in the quests. "Backend without AI" is the owner's personal rule for #3 only.

## Anti-goals

- Quests that are a copy-paste walkthrough of `contacts` with names swapped. Each quest states the
  goal and the reason, and points at the reference; the player does the translation.
- Quests that rot: stale paths, commands or links that a new player trips on first.

## Constraints

- Lives in the Udda repo; adds no runtime dependency to the app. The script needs only Node and an
  authenticated `gh`.
- Scripts in `scripts/` are `.mjs` (precedent: `scripts/zitadel-setup.mjs`, `scripts/prove-outside-layer.mjs`).
- The full-stack suite builds the Docker image; quests that need it tell the player to run
  `pnpm test:fullstack` locally (Udda has no CI workflow yet).
- Repo rules for markdown paths: `test/harness/harness.test.ts` already fails when docs name a missing
  repo path; the quests join that check.

## Approaches

Considered for "how does a player know a quest is done":

- **A. Prose "Done when" (chosen).** Goal, pointers, hints, a done-when checklist. Cheapest to build and
  keep in sync; the player self-checks.
- **B. Pre-written failing tests per quest.** Strongest signal, but fixes the contract and names for the
  player, takes test-writing out of the learning, and needs a reference solution to prove the tests pass.
- **C. A + a reference solution branch** with one commit per quest. Picked first, then dropped by the
  owner: the kit stays open ended, and the owner's own hand-written playthrough (#3) would otherwise
  need a solution written before it, by someone else.

Considered for how players get a repo: fork vs GitHub template. **Template (chosen):** fresh history,
can be private, no fork link, `gh repo create --template` works. This also fits Udda's main purpose as
a starter for new projects. Forks and clones keep working.

## Decisions

### Files

```
onboarding/
  README.md              who it is for, prerequisites (local env up per README), how to start
  quests/
    01-table.md
    02-contract.md
    ...
    side-attachments.md
    ...
scripts/onboarding-start.mjs
```

Each quest file has frontmatter and fixed sections:

```markdown
---
title: Repository and soft delete
track: core          # core | side
order: 3             # core only; side quests are unordered
depends: [2]         # core quest orders this one needs
---

## Goal
What to build and why Udda does it this way.

## Look at
- `server/features/contacts/contact.repository.ts`
- `.claude/rules/server/repository.md`

## Hints
2–4 short nudges, no code beyond an identifier or a one-liner.

## Done when
- [ ] checklist items the player can verify, including the test they write and the command that runs it

## Further reading
- Official docs only (stable links): e.g. Drizzle transactions, Postgres timestamp types.
```

Further reading sits on each quest, scoped to that quest's topic (Zitadel on the permissions quest,
NATS JetStream on the NATS side quest, Redis on the cache side quest). Official documentation only.

### Quest list

Core track, in order (each depends on the previous unless noted):

1. Table and Drizzle migration
2. oRPC contract and the OpenAPI spec
3. Repository and soft delete
4. Errors, mappers and use cases (one transaction per write)
5. Procedures, roles and permission checks (Zitadel login, `role.permissions` migration)
6. In-process domain events and a subscriber
7. Frontend: queries, mutations, pages with Pinia Colada, i18n strings, navigation entry
8. Tests across the levels: unit, integration, e2e (and when full-stack is the right level)

Testing also belongs in each quest's "Done when" (write the test for what you just built); quest 8
covers what a single step does not: e2e against the built server, and the full-stack suite.

Side quests, each optional and independent once the core track is done:

- Attachments with MinIO uploads
- Typesense search and the reindex cron (`cli enqueue` from a CronJob)
- CSV export as a pg-boss job on the worker
- Inbound webhook that creates todos
- NATS events out and in (consumer role)
- Realtime updates across 2 web replicas
- Due-date reminders through the notifications layer, triggered by a cron
- Redis cache for a read path

The `full-stack-feature` skill's steps are the source for the core track's order and pointers, but
quest text is written for a human, not an agent.

"Look at" may point anywhere in the repo, not only `contacts`. Every side quest has a precedent:
uploads in `server/features/files`, search in `server/features/contacts/search`, CSV export in
`server/features/exports`, webhooks in `server/features/inbound`, NATS in `layers/platform/server/lib/outbound`
and `inbound`, realtime in `layers/platform/server/lib/realtime`, notifications in `layers/notifications`,
cache in `layers/platform/server/lib/cache`. The existing code and the `.claude/rules` are the truth; if
writing a quest exposes a gap or bug in them, note it as an issue on Udda instead of papering over it
in the quest.

Paths the player will create are written with a placeholder (`server/features/<feature>/…`), which the
harness's `repoPaths` already skips (it filters `*`, `<`, `{`, `…`).

### Script: `scripts/onboarding-start.mjs`

```
node scripts/onboarding-start.mjs <owner/repo> [--create] [--private]
```

- `--create` runs `gh repo create <owner/repo> --template G0maa/udda` (public unless `--private`)
  and waits until the repo is ready; without it the repo must exist (fork or clone the player pushed).
- Reads the quest files from the local checkout (the version the player has), parses frontmatter.
- Creates labels `quest`, `core`, `side` if missing.
- Opens all issues in one run: core quests in `order`, then side quests. Title
  `Quest NN: <title>` / `Side quest: <title>`. Body is the file's markdown below the frontmatter, plus
  a `Depends on #n` line built from `depends` (issue numbers from this run) and, for side quests,
  `Depends on` the last core quest.
- Idempotent: skips a quest whose exact title already exists as an issue in the repo (any state), so a
  rerun after a failure completes the set without duplicates. Skipped quests still contribute their
  existing issue number to the `depends` mapping; existing issue bodies are never patched.
- Uses `gh` through `execFileSync` (no shell string building); no npm dependencies.

### Drift checks

- `test/harness/harness.test.ts`: add `onboarding/` to the markdown files whose backticked repo paths
  must exist, and add `onboarding` to the `REPO_PATH` prefixes so paths into it are checked elsewhere.
- A unit test for the script's pure parts (frontmatter parsing, ordering, `depends` → issue-number
  mapping, idempotent skip) with `gh` calls behind a small injectable function.
- A harness assertion that every quest file has the required frontmatter keys and all five sections,
  and that every `depends` entry names an existing core `order`.

### Repo changes outside `onboarding/`

- Mark G0maa/udda (the public repo; the private archive is `udda-spike` and is not involved) as a template repository (`gh repo edit G0maa/udda --template`). Outward-facing:
  confirm with the owner when executing.
- README "Where to look": one line pointing at `onboarding/README.md`.
- `.claude/CLAUDE.md` layout table: one row for `onboarding/`. Harness `REPO_PATH` update as above.
- A client project made from the template can delete `onboarding/`; nothing imports it.

## Left to the builder

- Quest prose: goals, hints, done-when items and further-reading links, grounded in the current
  `contacts` code and rules (verify every path and command while writing).
- Exact frontmatter parsing approach (a few lines of hand parsing is enough; no YAML dependency
  required unless one is already in the tree).
- How the script waits for a freshly created template repo to accept issues.
