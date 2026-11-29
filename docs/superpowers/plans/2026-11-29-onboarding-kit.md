# Onboarding Kit Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Quest files in `onboarding/quests/` plus a `gh`-based script that opens them as ordered issues in a player's repo, guarded by harness checks.

**Architecture:** Pure quest logic (parse, validate, order, issue title/body, open-with-skip) lives in `scripts/lib/quests.mjs` and is unit-tested with a fake `gh`. `scripts/onboarding-start.mjs` is a thin CLI that wires the real `gh` (via `execFileSync`) to it. The harness test reuses the same parser to check every quest file's shape and paths.

**Tech Stack:** Node 24 ESM (`.mjs`), `gh` CLI, Vitest (unit project), Markdown.

**Spec:** `docs/superpowers/specs/2026-11-29-onboarding-kit-design.md`

## Global Constraints

- No npm dependencies added. The script needs only Node and an authenticated `gh`.
- `gh` is called with `execFileSync('gh', [...args])`, never a shell string; issue bodies go through stdin (`--body-file -`).
- Template source repo: `G0maa/udda`.
- Quest sections, exactly and in this order: `## Goal`, `## Look at`, `## Hints`, `## Done when`, `## Further reading`.
- Frontmatter keys: `title` (string), `track` (`core` | `side`), `order` (core only, integer), `depends` (core only, inline list of core orders, e.g. `[2]`; `[]` for quest 1).
- Issue titles: `Quest NN: <title>` (two-digit order) for core, `Side quest: <title>` for side.
- Labels: `quest` on every issue, plus `core` or `side`.
- Quests are open ended: no reference solution, no pre-written tests, no code beyond an identifier or one-liner in hints. No mention of AI.
- Further reading: official documentation links only, scoped to the quest's topic.
- Paths the player will create use placeholders (`server/features/<feature>/…`); real paths in backticks must exist.
- Comments follow `.claude/rules/comments.md` (why, never what; no JSDoc tags).
- `pnpm lint` and `pnpm typecheck` pass before each commit. Commits go on `main` with a conventional prefix and the trailer `Co-Authored-By: <the model running the session> <noreply@anthropic.com>`.
- Implementers iterate on the touched test files only, then run `pnpm test:unit` once before handing back; pipe output through `rtk test` / `tail`.
- Investigation cap: after ~10 calls spent on library internals without progress, stop and report.
- Repetitive edits: batch them in one turn or one script, never one edit per turn.
- Read only your task's section of this plan and Global Constraints (grep for `### Task N`).

## Review Focus

1. **Rerun after a partial failure** (network drop after quest 3): existing quests are skipped by exact title and their issue numbers still feed `Depends on` links. Test in Task 1.
2. **Broken quest set** (duplicate core `order`, `depends` naming a missing order, side quest with `order`): the script refuses before creating any issue. Tests in Task 1 (`validateQuests`) and Task 2 (`--dry-run` exits non-zero).
3. **CRLF quest files** (a player on Windows with `core.autocrlf`): frontmatter and sections still parse. Test in Task 1.
4. **Bad invocation** (no repo, `udda` without owner, unknown flag): usage error, exit 1, no `gh` call. Test in Task 2 (`parseArgs`).
5. **`gh` missing or logged out, or a just-created template repo not ready**: clear error from `gh auth status`; readiness polled with a timeout. Manual check in Task 2.

---

### Task 1: Quest library

**Files:**
- Create: `scripts/lib/quests.mjs`, `scripts/lib/quests.d.mts`
- Test: `scripts/lib/quests.test.ts`
- Modify: `vitest.config.ts` (unit `include`: add `'scripts/**/*.test.ts'`)

**Interfaces:**
- Produces (types in `quests.d.mts`):
  - `type Quest = { file: string, title: string, track: 'core' | 'side', order?: number, depends: number[], body: string }`
  - `const REQUIRED_SECTIONS: readonly string[]` — the five section names, in order.
  - `parseQuest(markdown: string, file: string): Quest` — normalizes `\r\n` to `\n`; `body` is everything after the closing `---`, trimmed. Throws `Error` naming `file` when `title`/`track` is missing or `track` is not `core`/`side`.
  - `missingSections(body: string): string[]` — required sections absent as `## <name>` lines, or present out of order (report the out-of-order ones as missing).
  - `validateQuests(quests: Quest[]): string[]` — error strings; empty when valid. Errors: core without integer `order`, duplicate core `order`, side with `order` or non-empty `depends`, `depends` naming an order not among core quests, any `missingSections`. One string per problem, prefixed with the quest's `file`; a duplicate order is one error however many quests share it, and a quest's missing sections are one error listing them.
  - `sortQuests(quests: Quest[]): Quest[]` — core by `order`, then side by `title`.
  - `issueTitle(quest: Quest): string`
  - `issueBody(quest: Quest, issueByOrder: Map<number, number>, lastCoreIssue: number | undefined): string` — `quest.body`, then if there are dependencies a blank line and `Depends on #a, #b`. Core: from `depends` mapped through `issueByOrder`. Side: `lastCoreIssue`.
  - `type Gh = { issueNumbersByTitle(): Map<string, number>, createIssue(title: string, body: string, labels: string[]): number }`
  - `openQuests(quests: Quest[], gh: Gh): { created: string[], skipped: string[] }` — sorts, creates in order, skips existing titles (any state) but records their numbers in `issueByOrder` / as `lastCoreIssue`.

- [ ] **Step 1: Write the failing tests** in `scripts/lib/quests.test.ts`

```ts
import { describe, expect, it } from 'vitest'
import { issueBody, issueTitle, missingSections, openQuests, parseQuest, sortQuests, validateQuests } from './quests.mjs'

const sections = '## Goal\ng\n\n## Look at\nl\n\n## Hints\nh\n\n## Done when\nd\n\n## Further reading\nf'
const core = (order: number, depends: number[] = []) =>
  parseQuest(`---\ntitle: Core ${order}\ntrack: core\norder: ${order}\ndepends: [${depends.join(', ')}]\n---\n\n${sections}\n`, `0${order}.md`)
const side = (title: string) => parseQuest(`---\ntitle: ${title}\ntrack: side\n---\n${sections}\n`, `side-${title}.md`)

function fakeGh(existing: Record<string, number> = {}) {
  let next = 100
  const calls: { title: string, body: string, labels: string[] }[] = []
  return {
    calls,
    issueNumbersByTitle: () => new Map(Object.entries(existing)),
    createIssue(title: string, body: string, labels: string[]) {
      calls.push({ title, body, labels })
      return next++
    },
  }
}

describe('parseQuest', () => {
  it('reads frontmatter and body', () => {
    expect(core(3, [1, 2])).toMatchObject({ title: 'Core 3', track: 'core', order: 3, depends: [1, 2] })
    expect(core(3).body.startsWith('## Goal')).toBe(true)
  })
  it('parses CRLF files', () => {
    const quest = parseQuest(`---\r\ntitle: Win\r\ntrack: core\r\norder: 1\r\ndepends: []\r\n---\r\n${sections.replaceAll('\n', '\r\n')}`, 'w.md')
    expect(quest).toMatchObject({ title: 'Win', order: 1, depends: [] })
    expect(missingSections(quest.body)).toEqual([])
  })
  it('names the file when track is invalid', () => {
    expect(() => parseQuest('---\ntitle: X\ntrack: bonus\n---\n', 'bad.md')).toThrow('bad.md')
  })
})

describe('validateQuests', () => {
  it('accepts a valid set', () => expect(validateQuests([core(1), core(2, [1]), side('S')])).toEqual([]))
  it('rejects duplicate orders, unknown depends, side with order, missing sections', () => {
    const noSections = { ...side('T'), body: '## Goal\nx' }
    const sideWithOrder = { ...side('U'), order: 4 }
    expect(validateQuests([core(1), core(1), core(2, [9]), noSections, sideWithOrder])).toHaveLength(4)
  })
})

it('sorts core by order then side by title, and titles issues', () => {
  const sorted = sortQuests([side('B'), core(2, [1]), side('A'), core(1)])
  expect(sorted.map(issueTitle)).toEqual(['Quest 01: Core 1', 'Quest 02: Core 2', 'Side quest: A', 'Side quest: B'])
})

it('appends Depends on lines', () => {
  expect(issueBody(core(3, [1, 2]), new Map([[1, 10], [2, 11]]), 11)).toMatch(/\n\nDepends on #10, #11$/)
  expect(issueBody(side('S'), new Map(), 17)).toMatch(/\n\nDepends on #17$/)
  expect(issueBody(core(1), new Map(), undefined)).not.toContain('Depends on')
})

describe('openQuests', () => {
  it('creates every quest in order with labels', () => {
    const gh = fakeGh()
    openQuests([side('S'), core(2, [1]), core(1)], gh)
    expect(gh.calls.map(c => c.title)).toEqual(['Quest 01: Core 1', 'Quest 02: Core 2', 'Side quest: S'])
    expect(gh.calls[0]!.labels).toEqual(['quest', 'core'])
    expect(gh.calls[2]!.labels).toEqual(['quest', 'side'])
    expect(gh.calls[1]!.body).toMatch(/Depends on #100$/)
  })
  it('skips existing titles on a rerun and still links to them', () => {
    const gh = fakeGh({ 'Quest 01: Core 1': 7, 'Quest 02: Core 2': 8 })
    const result = openQuests([core(1), core(2, [1]), core(3, [2]), side('S')], gh)
    expect(result.skipped).toEqual(['Quest 01: Core 1', 'Quest 02: Core 2'])
    expect(gh.calls[0]!.body).toMatch(/Depends on #8$/)
    expect(gh.calls[1]!.body).toMatch(/Depends on #100$/)
  })
})
```

- [ ] **Step 2: Run to verify it fails**

Run: `pnpm vitest run --project unit scripts/lib/quests.test.ts 2>&1 | tail -15`
Expected: FAIL (module `./quests.mjs` not found). If the file is not collected at all, the `vitest.config.ts` include change is missing.

- [ ] **Step 3: Implement `scripts/lib/quests.mjs` and `scripts/lib/quests.d.mts`** per the Interfaces block. Hand-parse frontmatter (scalars plus the inline `[a, b]` list); no YAML dependency. The `.d.mts` declares the exports so `pnpm typecheck` accepts the import from the `.ts` test.

- [ ] **Step 4: Run to verify it passes**

Run: `pnpm vitest run --project unit scripts/lib/quests.test.ts 2>&1 | tail -15`
Expected: all tests PASS. Then `pnpm lint && pnpm typecheck 2>&1 | tail -5` clean.

- [ ] **Step 5: Commit**

```bash
git add scripts/lib/quests.mjs scripts/lib/quests.d.mts scripts/lib/quests.test.ts vitest.config.ts docs/superpowers/specs/2026-11-29-onboarding-kit-design.md docs/superpowers/plans/2026-11-29-onboarding-kit.md
git commit -m "feat: onboarding quest library"
```

### Task 2: `onboarding-start` CLI

**Files:**
- Create: `scripts/onboarding-start.mjs`
- Modify: `scripts/lib/quests.mjs`, `scripts/lib/quests.d.mts` (add `parseArgs`), `scripts/lib/quests.test.ts`

**Interfaces:**
- Consumes: everything from Task 1.
- Produces: `parseArgs(argv: string[]): { repo: string, create: boolean, private: boolean, dryRun: boolean }` — throws `Error('usage: node scripts/onboarding-start.mjs <owner/repo> [--create] [--private] [--dry-run]')` when the repo is missing or not `owner/name`, on an unknown flag, or when `--private` is given without `--create`.
- CLI: `node scripts/onboarding-start.mjs <owner/repo> [--create] [--private] [--dry-run]`

- [ ] **Step 1: Add failing `parseArgs` tests** to `scripts/lib/quests.test.ts`:

```ts
describe('parseArgs', () => {
  it('reads repo and flags', () => {
    expect(parseArgs(['me/todos', '--create', '--private'])).toEqual({ repo: 'me/todos', create: true, private: true, dryRun: false })
    expect(parseArgs(['me/todos', '--dry-run'])).toMatchObject({ dryRun: true, create: false })
  })
  it.each([[[]], [['todos']], [['me/todos', '--force']], [['me/todos', '--private']]])('rejects %j', (argv) => {
    expect(() => parseArgs(argv)).toThrow('usage:')
  })
})
```

- [ ] **Step 2: Run to verify they fail**, same command as Task 1. Expected: FAIL (`parseArgs` is not exported).

- [ ] **Step 3: Implement `parseArgs`, then `scripts/onboarding-start.mjs`**. In order:
  1. `parseArgs(process.argv.slice(2))`; on error, print the message to stderr and exit 1.
  2. Read `onboarding/quests/*.md` resolved relative to the script (`new URL('../onboarding/quests/', import.meta.url)`), then `parseQuest` each file and run `validateQuests`. On errors, print them and exit 1 before any `gh` call.
  3. `--dry-run`: print each `issueTitle` plus its labels and exit 0. Use placeholder numbers for links. No `gh` calls.
  4. `gh auth status`: on failure, print "gh is not installed or not logged in (run gh auth login)" and exit 1.
  5. `--create`: `gh repo create <repo> --template G0maa/udda --public|--private`. Then poll `gh api repos/<repo>` every 2 s until it succeeds, for at most 60 s, else exit 1 with a timeout message.
  6. Labels: `gh label create <name> --repo <repo> --force --color <hex>` for `quest`, `core`, `side`.
  7. The real `Gh`: `issueNumbersByTitle` runs `gh issue list --repo <repo> --state all --limit 1000 --json number,title`. `createIssue` runs `gh issue create --repo <repo> --title <t> --body-file - --label <a>,<b>` with the body on stdin, and parses the number from the returned URL's trailing `/issues/<n>`.
  8. `openQuests`, then print the created and skipped counts and the repo's issues URL.

- [ ] **Step 4: Verify**
  - `pnpm vitest run --project unit scripts/lib/quests.test.ts 2>&1 | tail -15` → PASS.
  - Manually, with a temporary quest folder: `mkdir -p onboarding/quests`, then write two valid files (`01-a.md` core order 1, `side-b.md`). Expect `node scripts/onboarding-start.mjs me/todos --dry-run` to list `Quest 01: …` then `Side quest: …` and exit 0. Expect `node scripts/onboarding-start.mjs todos; echo $?` to print the usage line and `1`. Change one file's `depends` to `[9]`: `--dry-run` prints the error and exits 1. Delete the temporary files afterwards (Task 3 writes the real ones).
  - `pnpm lint && pnpm typecheck 2>&1 | tail -5` clean.

- [ ] **Step 5: Commit**

```bash
git add scripts/onboarding-start.mjs scripts/lib/quests.mjs scripts/lib/quests.d.mts scripts/lib/quests.test.ts
git commit -m "feat: onboarding-start script opens quests as issues"
```

### Tasks 3–5: Quest files

Shared rules for the three writing tasks:
- One file per quest in `onboarding/quests/`, in the frontmatter and section format from Global Constraints.
- Ground every quest in the current code. Open each "Look at" file before citing it, and run or check every command you name against `package.json` and `.claude/CLAUDE.md`.
- **Goal:** 2–5 sentences, covering what to build for todos and why Udda does it this way.
- **Look at:** 2–5 backticked real paths (reference code plus the matching `.claude/rules/…` file).
- **Hints:** 2–4 bullets.
- **Done when:** 3–6 checkbox items the player can verify, always including the test they write and the command that runs it.
- **Further reading:** 2–4 official-doc links. Open each link to confirm it resolves.
- Aim for under ~80 lines per quest. Use the `full-stack-feature` skill (`.claude/skills/full-stack-feature/SKILL.md`) as the source of order and anchors, but write for a human, not an agent.
- If the code or a rule looks wrong or missing while you write, don't paper over it in the quest. List it in your hand-back report as a candidate Udda issue.
- Verify each task with `node scripts/onboarding-start.mjs me/todos --dry-run` (exit 0, your quests listed). Also run the path check: `grep -ohE '\`[a-z.][^\` ]*/[^\` ]*\`' onboarding/quests/*.md | tr -d '\`' | grep -v '[<*{…]' | while read p; do [ -e "${p%%:*}" ] || echo "MISSING $p"; done` (no output).

### Task 3: Core quests 1–4

**Files:** Create `onboarding/quests/01-table.md`, `02-contract.md`, `03-repository.md`, `04-use-cases.md`

| Order | Title | depends | Anchors and points to cover |
|---|---|---|---|
| 1 | Table and Drizzle migration | `[]` | `db/drizzle/schema.ts`, `db/drizzle/columns.ts`, `.claude/rules/db/migrations.md`. Covers `pnpm db:generate`, reading the SQL, `pnpm cli:dev migrate`, migrations through the CLI and never on startup, and UTC timestamp columns. Further reading: Drizzle schema and migrations, Postgres timestamp types. |
| 2 | oRPC contract and the OpenAPI spec | `[1]` | `shared/contract/contact.ts`, `shared/contract/index.ts`, `.claude/rules/server/procedure.md`. Covers the zod schemas, `.route({ method, path: '/v1/…' })`, and where the OpenAPI spec is served (find it in the code). Further reading: oRPC contract-first, zod. |
| 3 | Repository and soft delete | `[2]` | `server/features/contacts/contact.repository.ts`, `.claude/rules/server/repository.md`. Covers functions over `DrizzleExecutor`, `alive()`, `utcNow`, and an integration test with `pnpm test:integration`. Further reading: Drizzle queries and transactions. |
| 4 | Errors, mappers and use cases | `[3]` | `server/features/contacts/contact.errors.ts`, `contact.mappers.ts`, `server/features/contacts/use-cases/`, `.claude/rules/server/use-case.md`. Covers one function per use case, database first, writes in one transaction, and unit tests for mappers. Further reading: Drizzle transactions. |

- [ ] **Step 1:** Write the four files per the shared rules.
- [ ] **Step 2:** Run the two verification commands from the shared rules. Expected: dry run lists Quest 01–04, no `MISSING` lines.
- [ ] **Step 3:** Commit: `git add onboarding/quests && git commit -m "docs: onboarding core quests 1-4"`

### Task 4: Core quests 5–8

**Files:** Create `onboarding/quests/05-permissions.md`, `06-events.md`, `07-frontend.md`, `08-tests.md`

| Order | Title | depends | Anchors and points to cover |
|---|---|---|---|
| 5 | Procedures, roles and permission checks | `[4]` | `server/features/contacts/contact.router.ts`, `server/features/router.ts`, `.claude/rules/server/procedure.md`, and the auth code in `layers/platform`. Covers `requirePermissions('<entity>.<action>')`, granting permissions to roles in a migration, signing in through Zitadel, and the first-login 403 from the README. Further reading: Zitadel roles and authorizations, OIDC basics. |
| 6 | In-process domain events and a subscriber | `[4]` | `server/features/contacts/contact.events.ts`, `server/events/subscribers.ts`, `.claude/rules/server/events.md`. Covers `defineDomainEvent`, emitting inside the use case's transaction and why. |
| 7 | Frontend pages with Pinia Colada | `[5]` | `app/features/contacts/contact.queries.ts`, `app/pages/contacts/index.vue`, `i18n/locales/en.json`, `.claude/rules/app/data-fetching.md`, `.claude/rules/app/pages-components.md`. Covers query keys under `['<feature>', …]`, mutations and invalidation, strings in `en` and `nl`, and the navigation entry. Further reading: Pinia Colada, Nuxt UI, Nuxt i18n. |
| 8 | Tests across the levels | `[6, 7]` | `.claude/rules/tests.md`, `test/e2e/contacts.test.ts`, `test/fullstack/contacts.spec.ts`. Covers when each level is the right one, `pnpm test:e2e` (builds the app; stop app containers first), and `pnpm test:fullstack` locally against the compose app profile (it builds the Docker image, which is slow). Further reading: Vitest, `@nuxt/test-utils`, Playwright. |

- [ ] **Step 1:** Write the four files per the shared rules.
- [ ] **Step 2:** Run the verification commands. Expected: Quest 01–08 listed, no `MISSING`.
- [ ] **Step 3:** Commit: `git add onboarding/quests && git commit -m "docs: onboarding core quests 5-8"`

### Task 5: Side quests

**Files:** Create in `onboarding/quests/`: `side-attachments.md`, `side-search.md`, `side-csv-export.md`, `side-webhook.md`, `side-nats.md`, `side-realtime.md`, `side-reminders.md`, `side-cache.md` (all `track: side`, no `order`/`depends`)

| File | Title | Anchors |
|---|---|---|
| side-attachments | Attachments with MinIO uploads | `server/features/files`, `layers/platform/server/lib/files`. Further reading: MinIO / S3 presigned URLs. |
| side-search | Typesense search and the reindex cron | `server/features/contacts/search`, `.claude/rules/server/search.md`, `cli/`. Covers `cli enqueue` from a CronJob and the compose `cron` profile. Further reading: Typesense. |
| side-csv-export | CSV export as a job on the worker | `server/features/exports`, `server/jobs`, `.claude/rules/server/jobs.md`. Covers the `NUXT_ROLE=worker` process. Further reading: pg-boss. |
| side-webhook | Inbound webhook that creates todos | `server/features/inbound`, `layers/platform/server/lib/inbound`. Further reading: webhook signature verification (choose an official source). |
| side-nats | NATS events out and in | `layers/platform/server/lib/outbound`, `layers/platform/server/lib/inbound`, the consumer role. Further reading: NATS JetStream. |
| side-realtime | Realtime updates across 2 web replicas | `layers/platform/server/lib/realtime`, `test/fullstack/webhook-realtime.spec.ts`. Covers why 2 replicas and the compose app profile. Further reading: Server-Sent Events (MDN), Redis pub/sub. |
| side-reminders | Due-date reminders through notifications | `layers/notifications`, `cli/`. Covers a cron that enqueues a job which notifies. Further reading: pg-boss scheduling vs an external cron. |
| side-cache | Redis cache for a read path | `layers/platform/server/lib/cache`. Covers invalidation on the entity event. Further reading: Redis caching patterns, Nitro storage. |

Verify each anchor exists before using it (the table was surveyed at plan time; adjust a path that turns out wrong and say so in the hand-back report).

- [ ] **Step 1:** Write the eight files per the shared rules.
- [ ] **Step 2:** Run the verification commands. Expected: 8 core + 8 side listed, no `MISSING`.
- [ ] **Step 3:** Commit: `git add onboarding/quests && git commit -m "docs: onboarding side quests"`

### Task 6: Onboarding README, harness checks, repo docs

**Files:**
- Create: `onboarding/README.md`
- Modify: `test/harness/harness.test.ts`, `README.md` ("Where to look"), `.claude/CLAUDE.md` (Layout table row)

**Interfaces:**
- Consumes: `parseQuest`, `validateQuests` from `scripts/lib/quests.mjs`.

- [ ] **Step 1: Add failing harness tests** to `test/harness/harness.test.ts`:
  - Add `onboarding` to the `REPO_PATH` prefix alternation.
  - In `'names only repo paths that exist'`, add `'README.md'`, `'onboarding/README.md'` and `...markdownFiles('onboarding/quests')` to `files`.
  - Import `{ parseQuest, validateQuests } from '../../scripts/lib/quests.mjs'` and add a new test:

```ts
it('keeps every onboarding quest well formed', () => {
  const files = markdownFiles('onboarding/quests')
  const quests = files.map(file => parseQuest(read(file), file))
  expect(quests.filter(q => q.track === 'core')).toHaveLength(8)
  expect(quests.filter(q => q.track === 'side')).toHaveLength(8)
  expect(validateQuests(quests)).toEqual([])
})
```

- [ ] **Step 2: Run** `pnpm vitest run --project unit test/harness 2>&1 | tail -15`. Expected: FAIL on the missing `onboarding/README.md`. The quest test passes if Tasks 3–5 are done.

- [ ] **Step 3: Write the docs.**
  - `onboarding/README.md` covers who it's for (developers getting to know Udda); prerequisites (the README quick start working locally, `gh` logged in); how to start (`node scripts/onboarding-start.mjs <you>/todos --create`, or without `--create` for a repo you already made from the template or forked, plus `--dry-run`); and how quests work (core in order, side quests any time after, `contacts` as the worked example, no solution, "Done when" as your own check). It also says that a project started from the template can delete `onboarding/`.
  - Add one bullet to the root `README.md` "Where to look": the onboarding quests, linked to `onboarding/README.md`.
  - Add one row to the `.claude/CLAUDE.md` Layout table: `` `onboarding/` `` | Quests for building a feature module by hand; `scripts/onboarding-start.mjs` opens them as issues.

- [ ] **Step 4: Run** the harness again and `pnpm test:unit 2>&1 | tail -8`, then `pnpm lint && pnpm typecheck 2>&1 | tail -5`. Expected: all pass.

- [ ] **Step 5: Commit**

```bash
git add onboarding/README.md test/harness/harness.test.ts README.md .claude/CLAUDE.md
git commit -m "docs: onboarding README and harness checks for quests"
```

### Task 7: Mark Udda as a template (controller, inline)

- [ ] **Step 1:** Ask the owner to confirm, since this changes a public repo setting. Then run `gh repo edit G0maa/udda --template`.
- [ ] **Step 2:** Verify with `gh repo view G0maa/udda --json isTemplate`. Expected: `{"isTemplate":true}`.
- [ ] **Step 3:** Run `node scripts/onboarding-start.mjs G0maa/todos-check --dry-run`. Expected: 16 quests listed, exit 0. The live run against a real player repo happens in G0maa/udda#3.
