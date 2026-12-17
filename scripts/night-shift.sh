#!/usr/bin/env bash
# Tonight's night shift, kept alive through usage limits until 06:00.
# The maintainer starts it by hand:
#   cd /Users/rk-work/orca/workspaces/game-of-life/night && caffeinate -i scripts/night-shift.sh
# The night shift itself never runs this script.
set -uo pipefail
cd "$(dirname "$0")/.."

STOP_HHMM=0600                       # no relaunch from 06:00 ...
DAY_HHMM=1800                        # ... until 18:00 (so a 22:30 start counts as "before the stop")
WAIT_SECONDS=${WAIT_SECONDS:-900}    # between a limit and the next try
MAX_LAUNCHES=${MAX_LAUNCHES:-30}

NIGHT=${NIGHT_DATE:-$(date +%F)}     # fixed at the first launch, so relaunches after midnight keep the same branch
BRANCH="night/$NIGHT"
REPORT="docs/night-shift/reports/$NIGHT.md"
LOG_DIR="$HOME/.night-shift/game-of-life"
mkdir -p "$LOG_DIR"

past_stop() {
  local now=$((10#$(date +%H%M)))
  [ "$now" -ge $((10#$STOP_HHMM)) ] && [ "$now" -lt $((10#$DAY_HHMM)) ]
}

report_done() {
  git ls-tree -r --name-only "$BRANCH" -- "$REPORT" 2>/dev/null | grep -q . || [ -f "$REPORT" ]
}

FIRST="Load @docs/night-shift/AGENT_LOOP.md and run the night shift. Tonight's date is $NIGHT: the branch is $BRANCH and the report is $REPORT."
RESUME="Load @docs/night-shift/AGENT_LOOP.md and run the night shift. This run resumes tonight's run ($NIGHT) after a usage limit or API error stopped it. Stay on $BRANCH if it exists, and write the report to $REPORT. If the tree has uncommitted work, it belongs to the In Progress issue: keep it (don't stash it) and resume that issue from its last comment."

launch=0
while :; do
  if past_stop; then echo "$(date +%T) past 06:00: not launching."; break; fi
  if report_done; then echo "$(date +%T) report written: done."; break; fi
  if [ "$launch" -ge "$MAX_LAUNCHES" ]; then echo "$(date +%T) $MAX_LAUNCHES launches: giving up."; break; fi

  launch=$((launch + 1))
  prompt=$FIRST; [ "$launch" -gt 1 ] && prompt=$RESUME
  log="$LOG_DIR/$NIGHT-$launch.jsonl"
  echo "$(date +%T) launch $launch, log $log"

  claude -p --permission-mode auto --output-format stream-json --verbose "$prompt" > "$log" 2>&1
  code=$?

  if report_done; then echo "$(date +%T) report written: done."; break; fi

  # The last line of a stream-json run is the result event. Relaunch only after an error
  # (a usage limit, an overloaded API). A clean exit with no report is something else: stop and look.
  last=$(tail -n 1 "$log")
  if [ "$code" -ne 0 ] || printf '%s' "$last" | grep -qiE '"is_error":[[:space:]]*true|usage limit|limit reached|rate limit|overloaded'; then
    echo "$(date +%T) stopped (exit $code). Waiting $((WAIT_SECONDS / 60)) min."
    sleep "$WAIT_SECONDS"
    continue
  fi
  echo "$(date +%T) run ended with no report and no error. See $log."
  break
done
