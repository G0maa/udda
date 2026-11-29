#!/usr/bin/env bash
# Hits /healthz through the proxy and prints which replicas answered.
set -euo pipefail

URL="${1:-http://localhost:3000/healthz}"

for _ in $(seq 1 10); do
  curl -s "$URL" | grep -o '"replica": *"[^"]*"' | sed -E 's/.*"([^"]+)"$/\1/'
done | sort | uniq -c
