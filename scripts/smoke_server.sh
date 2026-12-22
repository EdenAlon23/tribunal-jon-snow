#!/usr/bin/env bash
# Asks a running server for one scripted trial and waits for its end. No model is called.
# Usage: smoke_server.sh <base url> <access code>
set -euo pipefail
base=$1 code=$2

for _ in $(seq 30); do curl -fsS "$base/api/health" 2>/dev/null && break; sleep 1; done
echo

start() { curl -sS -o "$1" -w '%{http_code}' -X POST "$base/api/trials" -H 'Content-Type: application/json' -H "X-Access-Code: $2" -d '{"panelId":"scripted"}'; }
answer=$(mktemp)
status=$(start "$answer" "not-$code")
[ "$status" = 401 ] || { echo "A wrong code got $status, not 401."; exit 1; }
status=$(start "$answer" "$code")
[ "$status" = 202 ] || { echo "Starting a trial got $status, not 202."; cat "$answer"; exit 1; }
id=$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["id"])' "$answer")

for _ in $(seq 60); do
  status=$(curl -fsS "$base/api/trials/$id" | python3 -c 'import json,sys; print(json.load(sys.stdin)["status"])')
  [ "$status" = running ] || break
  sleep 1
done
echo "Trial $id: $status"
[ "$status" = completed ]
curl -fsS "$base/api/trials/$id/protocol.md" | grep -q '^## The three verdicts'
