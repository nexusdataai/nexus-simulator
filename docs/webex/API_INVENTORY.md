# Webex / WXCC API inventory (StarHub → Nexus simulator)

Canonical simulator host: Nexus Enterprise Simulator API (`/api/v1/simulator/*`, `/api/v1/webex/*` mock).

StarHub/Revup references: `nexus-telco-revup` (same as legacy `starhub-backend` / `starhub-ui` for WXCC surfaces).

## Mount points

| Surface | Nexus simulator prefix | Revup gateway prefix |
|---------|------------------------|----------------------|
| WXCC simulator | `/api/v1/simulator` | `/api/v1/simulator` (duplicate service until env points at simulator) |
| Webex connector (mock) | `/api/v1/webex` | `/api/v1/webex` (real AWS/Cisco on Revup; mock on simulator) |

**Service layer:** [`plugins/wxcc/service.py`](../src/nexus_simulator/plugins/wxcc/service.py) matches Revup `wxcc_simulator_service.py` with library wiring (no `vpc_boto3_client`; in-memory when `bucket` is empty — no S3 calls).

Environment:

| Variable | Purpose |
|----------|---------|
| `WXCC_SIMULATOR_BASE_URL` | Call scripts / `wxcc_api.py` base (include path: `…/api/v1/simulator`) |
| `WXCC_SIMULATOR_PUBLIC_URL` | Browser/cluster-reachable WXCC base (recording links, `GET /status` `api_base_url`) |
| `NEXUS_SIMULATOR_PUBLIC_ORIGIN` | Optional `https://host` for Webex mock + OAuth (default: derived from public/base URL) |
| `WXCC_SIM_TOKEN` | Bearer token for WXCC-compatible routes (default `test-token-12345`) |
| `WXCC_SIMULATOR_ENABLED` | Feature gate on HTTP router (`true` default) |
| `WEBEX_CONNECTOR_MOCK_AUTH` | If `false`, mock connector requires `X-Nexus-Api-Key` (default: auth bypass) |

### Revup local K3s (tunnel hostnames)

Telco Revup backend (`telco-revup-local-backend`):

```bash
WXCC_SIMULATOR_ENABLED=true
WXCC_SIMULATOR_BASE_URL=https://simulator.yourbrain.tech/api/v1/simulator
WXCC_SIMULATOR_PUBLIC_URL=https://simulator.yourbrain.tech/api/v1/simulator
WEBEX_CONNECTOR_MOCK_URL=https://simulator.yourbrain.tech/api/v1/webex
NEXUS_SIMULATOR_UI_URL=https://simulator.yourbrain.tech
WXCC_SIM_TOKEN=test-token-12345
WXCC_SIM_ORG_ID=sim-org-001
```

Nexus Simulator: set `WXCC_SIMULATOR_PUBLIC_URL` and CORS to include `https://revup.yourbrain.tech`.

---

## A. WXCC simulator REST (`/api/v1/simulator`)

**StarHub source:** `nexus-telco-revup/backend/src/apis/wxcc_simulator_api.py`  
**Nexus implementation:** `src/nexus_simulator/server/routers/wxcc.py`  
**Service:** `src/nexus_simulator/plugins/wxcc/service.py`  
**Route parity check:** `scripts/wxcc-simulator/check_route_parity.py`

| Method | Path | Auth | Consumer |
|--------|------|------|----------|
| GET | `/tasks` | Bearer if header sent | UI, `wxcc_api.py` |
| POST | `/captures/query` | Bearer required | UI, `wxcc_api.py` |
| GET | `/recordings/{id}` | Optional Bearer | UI, downloads |
| GET | `/recordings/{id}/url` | Bearer required | Presigned URL clients |
| GET | `/status` | None | Admin UI |
| GET | `/admin/tasks` | None | Admin UI (filtered list) |
| POST | `/tasks` | None | Admin CRUD |
| PUT | `/tasks/{task_id}` | None | Admin CRUD |
| DELETE | `/tasks/{task_id}` | None | Admin CRUD |
| POST | `/tasks/{task_id}/recordings` | None | Upload WAV |
| POST | `/seed` | None | UI, MCP tool |
| POST | `/reset` | None | UI, MCP tool |
| GET/POST/DELETE | `/sample-recordings` | None | UI sample library |
| GET | `/health` | None | Probes, verification |

**UI client:** `frontend/src/services/wxccSimulatorService.ts` (Revup and simulator UI copies).

**Call pipeline:** `backend/scripts/call-scripts/wxcc_api.py` → `{WXCC_SIMULATOR_BASE_URL}/tasks`, `/captures/query`.

**MCP:** `wxcc_simulator_tool` → same service operations (`src/nexus_simulator/server/mcp_wxcc.py`).

---

## B. Webex connector REST (`/api/v1/webex`) — simulated on Nexus

**StarHub source:** `nexus-telco-revup/backend/src/apis/webex_connector_api.py`  
**Nexus implementation:** `src/nexus_simulator/server/routers/webex_connector.py`  
**Service:** `src/nexus_simulator/plugins/webex_connector/service.py` (in-memory; backs onto WXCC plugin)

| Method | Path | Revup auth | Simulator auth |
|--------|------|------------|----------------|
| POST | `/oauth/init` | Admin session | Dev bypass or API key |
| POST | `/oauth/callback` | Admin session | Dev bypass or API key |
| POST | `/oauth/exchange-code` | Admin session | Dev bypass or API key |
| POST | `/oauth/save-direct-tokens` | Admin session | Dev bypass or API key |
| GET | `/config` | Session | Dev bypass or API key |
| PUT | `/config` | Admin session | Dev bypass or API key |
| DELETE | `/config` | Admin session | Dev bypass or API key |
| POST | `/diagnostics` | Session | Dev bypass or API key |
| POST | `/calls/search` | Session | Dev bypass or API key |
| GET | `/calls/{session_id}/recording` | Session | Dev bypass or API key |

**UI client:** `nexus-telco-revup/frontend/src/services/webexConnectorService.ts`.

Mock connector does not call Cisco; search/diagnostics/readings use WXCC simulator task/recording data.

---

## C. Verification entry points

| Tool | Path |
|------|------|
| Parity script | `python3 scripts/wxcc-simulator/check_route_parity.py` |
| API smoke (deploy) | `scripts/wxcc-simulator/verify-api.sh` |
| Pytest contract | `tests/e2e/test_wxcc_simulator_api_contract.py` |
| Connector mock e2e | `tests/e2e/test_webex_connector_mock_api.py` |
| Simulator UI | WXCC panel → “API verification” checklist |