#!/usr/bin/env bash
# The gate. One command, every check, stops at the first failure.
# The night shift runs it before every commit (AGENT_LOOP.md steps 0.6, 10, 11).
set -euo pipefail
cd "$(dirname "$0")/.."

echo "== writing lint: no em dashes in tracked text (SPEC.md aside)"
emdash=$(printf '\xe2\x80\x94')
hits=$(git ls-files -z --cached --others --exclude-standard -- . ':!SPEC.md' ':!pnpm-lock.yaml' | xargs -0 grep -nI -- "$emdash" 2>/dev/null || true)
if [ -n "$hits" ]; then
  echo "$hits"
  echo "FAIL: em dashes found. Rewrite the sentence (a colon, a comma or two sentences)."
  exit 1
fi

if [ -f package.json ]; then
  echo "== pnpm check"
  export WRANGLER_SEND_METRICS=false
  pnpm check
else
  # Until the scaffold issue adds package.json. The scaffold issue deletes this branch,
  # so a missing package.json fails the gate from then on.
  echo "== no package.json yet: the scaffold issue adds pnpm check"
fi

echo "== gate passed"
