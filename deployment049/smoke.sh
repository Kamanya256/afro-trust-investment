#!/usr/bin/env bash
set -euo pipefail
base="${1:-http://127.0.0.1:8080}"
for path in / /investments /global-sourcing /account/investor-relations; do
  curl -fsS --max-time 15 "$base$path" | grep -qi '<html' || { echo "FAIL $path"; exit 1; }
  echo "PASS SPA $path"
done
curl -fsS --max-time 15 "$base/api/health" | python3 -c 'import json,sys; assert json.load(sys.stdin)["success"] is True'
echo 'PASS API health'
for path in /api/investor-relations/preferences /api/investor-relations/messages; do
  code=$(curl -sS --max-time 15 -o /dev/null -w '%{http_code}' "$base$path")
  case "$code" in 401|403) echo "PASS private $path";; *) echo "FAIL $path HTTP $code"; exit 1;; esac
done
