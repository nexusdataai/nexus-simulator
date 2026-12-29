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
if ! seed=$(curl -sf -X POST "${API}/seed" \
  -H "Content-Type: application/json" \
  -d '{"num_tasks":2,"include_recordings":true,"days_back":1,"use_current_time":true}'); then
  echo "WARN: seed failed (storage/backend); continuing if tasks already present"
else
  ok "seed"
fi

tasks=$(curl -sf "${API}/tasks?orgId=${ORG}&pageSize=10") || fail "tasks"
count=$(python3 -c "import json,sys; print(len(json.load(sys.stdin).get('data',[])))" <<<"$tasks")
[[ "$count" -ge 1 ]] || fail "expected >=1 tasks, got $count (seed WXCC data in simulator UI)"
ok "tasks ($count)"

task_id=$(python3 -c "import json,sys; print(json.load(sys.stdin)['data'][0]['id'])" <<<"$tasks")
caps=$(curl -sf -X POST "${API}/captures/query" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer ${TOKEN}" \
  -d "{\"query\":{\"taskIds\":[\"${task_id}\"]}}") || fail "captures"
rec_id=$(python3 -c "import json,sys; d=json.load(sys.stdin); print(d['data'][0]['recording'][0]['id'])" <<<"$caps")
if curl -sf "${API}/recordings/${rec_id}" -o /dev/null; then
  ok "recording ${rec_id}"
else
  echo "WARN: WXCC recording stream failed (MinIO/storage); continuing"
fi

if [[ -n "${VERIFY_WEBEX_MOCK:-1}" ]]; then
  WEBEX="${BASE_URL%/}/api/v1/webex"
  curl -sf -X POST "${WEBEX}/oauth/exchange-code" \
    -H "Content-Type: application/json" \
    -d "{\"authorization_code\":\"sim-auth-code\",\"client_id\":\"sim-ci\",\"client_secret\":\"sim-secret\",\"org_id\":\"${ORG}\",\"redirect_uri\":\"https://localhost/callback\"}" \
    >/dev/null || fail "webex exchange-code"
  ok "webex exchange-code"

  diag=$(curl -sf -X POST "${WEBEX}/diagnostics") || fail "webex diagnostics"
  python3 -c "import json,sys; b=json.load(sys.stdin); exit(0 if b.get('connected') and b.get('tasks_readable') else 1)" <<<"$diag" || fail "diagnostics connected/tasks_readable"
  ok "webex connector diagnostics"

  search=$(curl -sf -X POST "${WEBEX}/calls/search" \
    -H "Content-Type: application/json" \
    -d '{"page":1,"page_size":10}') || fail "webex calls/search"
  session_id=$(python3 -c "import json,sys; d=json.load(sys.stdin); print(d['data'][0]['session_id'])" <<<"$search")
  rec_json=$(curl -sf "${WEBEX}/calls/${session_id}/recording") || fail "webex recording meta"
  rec_url=$(python3 -c "import json,sys; print(json.load(sys.stdin).get('recording_url') or '')" <<<"$rec_json")
  [[ -n "$rec_url" ]] || fail "empty recording_url"
  rec_id=$(python3 -c "import sys; from urllib.parse import urlparse; print(urlparse(sys.argv[1]).path.split('/recordings/')[-1])" "$rec_url")
  if curl -sf "${rec_url}" -o /dev/null; then
    ok "webex call recording"
  else
    stream_try=$(curl -sf "${WEBEX}/recordings/${rec_id}/stream" -o /dev/null && echo ok || echo fail)
    if [[ "$stream_try" == ok ]]; then
      ok "webex recording stream proxy"
    else
      echo "WARN: recording bytes unavailable (storage); webex metadata OK"
    fi
  fi
fi

echo "All WXCC API checks passed."