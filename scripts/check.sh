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

echo "== pnpm check: typecheck, lint, vitest, Playwright"
export WRANGLER_SEND_METRICS=false
pnpm check

echo "== gate passed"
