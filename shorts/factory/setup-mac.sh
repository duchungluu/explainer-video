#!/usr/bin/env bash
# One-time setup of the DaddyButWhy? factory on a Mac (Apple Silicon or Intel).
#   bash shorts/factory/setup-mac.sh                 # install everything + YouTube sign-in
#   bash shorts/factory/setup-mac.sh --schedule 2 09:00   # also run daily: 2 Shorts every day at 09:00
set -euo pipefail
cd "$(dirname "$0")/../.."
REPO="$PWD"
say() { printf "\n\033[1;36m==> %s\033[0m\n" "$*"; }

say "Homebrew"
if ! command -v brew >/dev/null; then
  echo "Install Homebrew first: https://brew.sh  (then re-run this script)"; exit 1
fi
eval "$(brew shellenv)"

say "node, ffmpeg, python"
brew list node >/dev/null 2>&1 || brew install node
brew list ffmpeg >/dev/null 2>&1 || brew install ffmpeg
brew list python@3.12 >/dev/null 2>&1 || brew install python@3.12

say "Chrome (the renderer drives your installed Chrome headlessly)"
if [ ! -d "/Applications/Google Chrome.app" ] && [ ! -d "/Applications/Chromium.app" ]; then
  brew install --cask google-chrome
fi

say "Python venv (edge-tts, numpy, scipy, pillow)"
[ -d .venv ] || "$(brew --prefix python@3.12)/bin/python3.12" -m venv .venv
.venv/bin/python -m pip install -q --upgrade pip
.venv/bin/python -m pip install -q edge-tts numpy scipy pillow

say "npm install"
npm install --no-audit --no-fund

say "Claude Code CLI (writes each episode)"
if ! command -v claude >/dev/null; then
  echo "Install Claude Code: https://claude.com/claude-code  (npm i -g @anthropic-ai/claude-code), run 'claude' once to sign in, then re-run."; exit 1
fi
claude -p "Reply with OK" --max-turns 1 >/dev/null || { echo "claude is installed but not signed in - run 'claude' once and log in"; exit 1; }

say "YouTube sign-in for DaddyButWhy?"
if [ ! -f "$HOME/.youtube/client_secret.json" ]; then
  echo "Copy client_secret.json (Google OAuth desktop client) to ~/.youtube/client_secret.json, then re-run."
  echo "(On the Windows PC it is C:\\Users\\<you>\\.youtube\\client_secret.json.)"; exit 1
fi
if ! node tools/youtube/whoami.mjs 2>/dev/null | grep -q UCD72gXNgAV4sJuSBZf_uwhg; then
  echo "A browser opens: choose the DaddyButWhy? channel and allow access."
  node tools/youtube/auth.mjs
fi
node tools/youtube/whoami.mjs

say "Smoke test: voice for the pilot"
.venv/bin/python core/audio/tts_align.py --text "Daddy, why?" --voice en-US-AvaNeural --out-wav /tmp/dw-test.wav >/dev/null && echo "edge-tts OK"

if [ "${1:-}" = "--schedule" ]; then
  PER_DAY="${2:-1}"; AT="${3:-09:00}"; H="${AT%%:*}"; M="${AT##*:}"
  PLIST="$HOME/Library/LaunchAgents/com.daddyexplainkid.daily.plist"
  mkdir -p "$HOME/Library/LaunchAgents" "$REPO/logs"
  cat > "$PLIST" <<PL
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>com.daddyexplainkid.daily</string>
  <key>ProgramArguments</key><array><string>/bin/bash</string><string>$REPO/shorts/factory/daily.sh</string><string>$PER_DAY</string></array>
  <key>StartCalendarInterval</key><dict><key>Hour</key><integer>$((10#$H))</integer><key>Minute</key><integer>$((10#$M))</integer></dict>
  <key>StandardOutPath</key><string>$REPO/logs/launchd.out.log</string>
  <key>StandardErrorPath</key><string>$REPO/logs/launchd.err.log</string>
</dict></plist>
PL
  launchctl unload "$PLIST" 2>/dev/null || true
  launchctl load "$PLIST"
  say "Scheduled: $PER_DAY Short(s) every day at $AT (launchd com.daddyexplainkid.daily). The Mac must be awake then:"
  echo "  sudo pmset repeat wakeorpoweron MTWRFSU $(printf %02d $((10#$H))):$(printf %02d $(( (10#$M + 55) % 60 ))):00   # optional: wake it a few minutes early"
  echo "  Stop with: launchctl unload $PLIST"
fi
say "Done. Make one now with:  node shorts/factory/next.mjs --count 1 --privacy private"
