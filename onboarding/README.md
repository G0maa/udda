# Onboarding quests

Eight core quests and eight side quests for developers getting to know Udda. You build a small feature module (a todo list) by hand, the way the `contacts` module does it.

## Before you start

- The quick start in the root [README](../README.md) works on your machine: the stack is up, you can sign in and `pnpm dev` runs.
- `gh` is installed and logged in (`gh auth login`).

## Start

Each quest becomes an issue in your own repository. Make that repository from the template and open the quests in one step:

```bash
node scripts/onboarding-start.mjs <you>/todos --create
```

`--create` makes the repository from the `G0maa/udda` template (public; add `--private` for a private one) and then creates the issues. Without `--create`, the repository must already exist, from the template or as a fork: `node scripts/onboarding-start.mjs <you>/todos`.

Add `--dry-run` to print the issue titles without calling `gh`. It still needs the repository argument. Running the command again skips quests that already exist as issues, so it is safe to repeat after a failure.

## How the quests work

- Do the core quests (`Quest 01` to `Quest 08`) in order. Each one names the quests it depends on.
- Side quests can be done in any order once you have finished the core quests.
- The `contacts` module is your worked example: read it before you write your own.
- There is no solution and there are no ready-made tests. "Done when" is your own check; you decide when it is met.

## After onboarding

A project started from the template can delete `onboarding/` and `scripts/onboarding-start.mjs`.
