#!/usr/bin/env bash
# Stop hook: lint + typecheck after a turn that changed files. Exit 2 hands the failure back to Claude.
set -uo pipefail

input=$(cat)
cd "${CLAUDE_PROJECT_DIR:-$(git rev-parse --show-toplevel)}" || exit 0

# Already continuing because of this hook: do not block again (no loop).
[ "$(jq -r '.stop_hook_active // false' <<<"$input")" = "true" ] && exit 0
[ -z "$(git status --porcelain)" ] && exit 0

log=$(mktemp)
trap 'rm -f "$log"' EXIT
if ! { pnpm lint && pnpm typecheck; } >"$log" 2>&1; then
  echo "pnpm lint / pnpm typecheck failed; fix before finishing:" >&2
  tail -n 40 "$log" >&2
  exit 2
fi
exit 0
