# Git workflow

- Commit on `main` unless the user asks for a branch.
- Commit or push only when the user asks. Push `main` only on request.
- Before committing, `pnpm lint` and `pnpm typecheck` pass (the Stop hook runs both on every turn
  that changed files). Stage lockfile changes with the manifest change that caused them.
- Commit messages: a conventional prefix (`feat:`, `fix:`, `docs:`, `test:`, `chore:`, `style:`)
  and a subject that says what changed. Keep pure formatting (`pnpm lint:fix`) in its own commit.
- An agent co-authoring a commit adds a `Co-Authored-By` trailer naming **the model actually
  running the session**. Never copy a trailer from an earlier commit.
- Never `docker compose down -v` (wipes the seeded database, Zitadel and the PAT); stop app
  services with `docker compose stop web1 web2 worker consumer proxy`.
