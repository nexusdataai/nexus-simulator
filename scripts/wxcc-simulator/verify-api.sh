#!/usr/bin/env bash
# Smoke-test WXCC simulator HTTP API (deploy / local K3s).
set -euo pipefail

BASE_URL="${BASE_URL:-http://127.0.0.1:30802}"
API="${BASE_URL%/}/api/v1/simulator"
TOKEN="${WXCC_SIM_TOKEN:-test-token-12345}"
ORG="${WXCC_SIM_ORG_ID:-sim-org-001}"

fail() { echo "FAIL: $*" >&2; exit 1; }
ok() { echo "OK: $*"; }

echo "WXCC verify-api → ${API}"

code=$(curl -sf -o /tmp/wxcc-health.json -w "%{http_code}" "${API}/health") || fail "health unreachable"
[[ "$code" == "200" ]] || fail "health HTTP $code"
ok "health"

if ! curl -sf -X POST "${API}/reset" >/dev/null; then
  echo "WARN: reset failed (WXCC_SIMULATOR_ENABLED or cluster policy); continuing"
fi
seed=$(curl -sf -X POST "${API}/seed" \
  -H "Content-Type: application/json" \
  -d '{"num_tasks":2,"include_recordings":true,"days_back":1,"use_current_time":true}') || fail "seed"
ok "seed"

tasks=$(curl -sf "${API}/tasks?orgId=${ORG}&pageSize=10") || fail "tasks"
count=$(python3 -c "import json,sys; print(len(json.load(sys.stdin).get('data',[])))" <<<"$tasks")
[[ "$count" -ge 2 ]] || fail "expected >=2 tasks, got $count"
ok "tasks ($count)"

task_id=$(python3 -c "import json,sys; print(json.load(sys.stdin)['data'][0]['id'])" <<<"$tasks")
caps=$(curl -sf -X POST "${API}/captures/query" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer ${TOKEN}" \
  -d "{\"query\":{\"taskIds\":[\"${task_id}\"]}}") || fail "captures"
rec_id=$(python3 -c "import json,sys; d=json.load(sys.stdin); print(d['data'][0]['recording'][0]['id'])" <<<"$caps")
curl -sf "${API}/recordings/${rec_id}" -o /dev/null || fail "recording stream"
ok "recording ${rec_id}"

if [[ -n "${VERIFY_WEBEX_MOCK:-1}" ]]; then
  WEBEX="${BASE_URL%/}/api/v1/webex"
  diag=$(curl -sf -X POST "${WEBEX}/diagnostics") || fail "webex diagnostics"
  python3 -c "import json,sys; b=json.load(sys.stdin); exit(0 if b.get('tasks_readable') else 1)" <<<"$diag" || fail "diagnostics tasks_readable"
  ok "webex connector diagnostics"
fi

echo "All WXCC API checks passed."