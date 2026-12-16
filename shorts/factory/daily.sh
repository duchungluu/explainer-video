#!/usr/bin/env bash
# launchd entry point: pull the latest code, then make + render + upload N Shorts as PUBLIC.
# Logs: logs/daily-YYYY-MM-DD.log. Usage: daily.sh [count] [privacy]
set -uo pipefail
cd "$(dirname "$0")/../.."
mkdir -p logs
LOG="logs/daily-$(date +%F).log"
export PATH="/opt/homebrew/bin:/usr/local/bin:$HOME/.local/bin:$HOME/.npm-global/bin:$PATH"
{
  echo "=== $(date) daily run: ${1:-1} video(s), ${2:-public} ==="
  git pull --ff-only || echo "git pull failed - continuing with local code"
  node shorts/factory/next.mjs --count "${1:-1}" --privacy "${2:-public}"
  status=$?
  # Keep the question bank's progress in git so the PC and Mac agree on what's done.
  git add shorts/questions.json shorts/episodes 2>/dev/null && git commit -qm "factory: daily run $(date +%F)" && git push -q || true
  echo "=== exit $status at $(date) ==="
} >> "$LOG" 2>&1
