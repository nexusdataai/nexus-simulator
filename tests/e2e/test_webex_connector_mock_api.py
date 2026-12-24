"""E2E tests for mock Webex connector (/api/v1/webex)."""

from __future__ import annotations

from fastapi.testclient import TestClient

from nexus_simulator.testing import make_test_app

WEBEX = "/api/v1/webex"
SIM = "/api/v1/simulator"


def test_oauth_and_config_roundtrip() -> None:
    client = TestClient(make_test_app())
    init = client.post(
        f"{WEBEX}/oauth/init",
        json={"client_id": "cid", "redirect_uri": "http://localhost/cb"},
    )
    assert init.status_code == 200
    state = init.json()["state"]

    cb = client.post(
        f"{WEBEX}/oauth/callback",
        json={
            "code": "code1",
            "state": state,
            "code_verifier": init.json()["code_verifier"],
            "client_id": "cid",
            "client_secret": "sec",
            "redirect_uri": "http://localhost/cb",
        },
    )
    assert cb.status_code == 200

    cfg = client.get(f"{WEBEX}/config")
    assert cfg.status_code == 200
    assert cfg.json()["config"]["simulator_mode"] is True


def test_diagnostics_after_seed() -> None:
    client = TestClient(make_test_app())
    client.post(f"{SIM}/reset")
    client.post(
        f"{SIM}/seed",
        json={
            "num_tasks": 3,
            "include_recordings": True,
            "days_back": 1,
            "use_current_time": True,
        },
    )

    diag = client.post(f"{WEBEX}/diagnostics")
    assert diag.status_code == 200
    body = diag.json()
    assert body["tasks_readable"] is True
    assert body["task_count"] >= 3

    search = client.post(
        f"{WEBEX}/calls/search",
        json={"page": 1, "page_size": 10},
    )
    assert search.status_code == 200
    assert len(search.json()["data"]) >= 3