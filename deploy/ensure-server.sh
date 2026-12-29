#!/bin/zsh
# Ensure the sgs.liulesi.cc local service is loaded in the current GUI session.
set -u
ROOT="/Users/odys/4-farm/sangoku-sim"
DOMAIN="gui/$(id -u)"
LABEL="com.odys.sangoku-sim"
if curl -fsS --max-time 3 http://127.0.0.1:8794/api/health >/dev/null 2>&1; then
  exit 0
fi
if ! launchctl print "$DOMAIN/$LABEL" >/dev/null 2>&1; then
  launchctl bootstrap "$DOMAIN" "$ROOT/deploy/com.odys.sangoku-sim.plist" 2>/dev/null || true
else
  launchctl kickstart -k "$DOMAIN/$LABEL" 2>/dev/null || true
fi
