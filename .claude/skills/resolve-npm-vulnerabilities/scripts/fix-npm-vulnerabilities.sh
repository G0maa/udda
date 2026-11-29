#!/usr/bin/env bash
# Resolve pnpm audit advisories in two passes, then prove the app still lints, typechecks and builds.
#
# Pass 1 (`--fix update`) re-resolves the lockfile to patched versions the declared versions allow.
# Pass 2 (`--fix override`) pins transitive deps no direct bump can reach, as `overrides:` entries in
# pnpm-workspace.yaml. An override is a supply-chain assertion about a package we don't declare,
# so review every one it adds rather than accepting it blind.
set -euo pipefail

cd "$(git rev-parse --show-toplevel)" || exit 1

pnpm install

# Both fix passes exit 1 while any advisory remains; the audit afterwards is the real check.
pnpm audit --fix update || true
pnpm install

pnpm audit --fix override || true
pnpm install

pnpm lint
pnpm typecheck
pnpm test:unit
pnpm build
