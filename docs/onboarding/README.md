# Onboarding quests

Ten core quests and eight side quests for developers getting to know Udda. You build a small feature module (a todo list) by hand, the way the `contacts` module does it.

## Before you start

- Quest 00 gets the stack running from the root [README](../../README.md) quick start: you sign in and the unit and integration suites pass.
- `gh` is installed and logged in (`gh auth login`).

## Start

Each quest becomes an issue in your own repository. Make that repository from the template and open the quests in one step:

```bash
node scripts/onboarding-start.mjs <you>/todos --create
```

`--create` makes the repository from the `G0maa/udda` template (public; add `--private` for a private one) and then creates the issues. Then clone it, run the quick start in it and build your module there:

```bash
gh repo clone <you>/todos
```

Without `--create`, the repository must already exist, from the template or as a fork: `node scripts/onboarding-start.mjs <you>/todos`. Forks have Issues turned off, so turn them on first with `gh repo edit <you>/todos --enable-issues`.

Add `--dry-run` to print the issue titles without calling `gh`. It still needs the repository argument. Running the command again, with or without `--create`, skips a repository that already exists and quests that already exist as issues, so it is safe to repeat after a failure.

## How the quests work

- Do the core quests (`Quest 00` to `Quest 09`) in order. Each one names the quests it depends on.
- Quests 01 to 03 take one use case, creating a todo, from the table to the browser. Quests 04 to 07 add one use case each.
- Side quests can be done in any order once you have finished the core quests.
- The `contacts` module is your worked example: read it before you write your own.
- There is no solution and there are no ready-made tests. "Done when" is your own check; you decide when it is met.

## After onboarding

A project started from the template can delete the kit. Remove `docs/onboarding/`, `scripts/onboarding-start.mjs`, `scripts/lib/quests.mjs` with its `quests.d.mts` and `tests/quests.unit.test.ts`, the `docs/onboarding/` row in `.claude/CLAUDE.md` and the onboarding lines in the root `README.md`. Nothing else imports it.
