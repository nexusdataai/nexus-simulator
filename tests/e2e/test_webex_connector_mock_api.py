"""E2E tests for mock Webex connector (/api/v1/webex)."""

from __future__ import annotations

from urllib.parse import urlparse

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


def test_oauth_authorize_redirect() -> None:
    client = TestClient(make_test_app(), follow_redirects=False)
    resp = client.get(
        f"{WEBEX}/oauth/authorize",
        params={
            "client_id": "cid",
            "redirect_uri": "http://localhost/cb",
            "state": "st1",
        },
    )
    assert resp.status_code == 302
    assert "code=sim-auth-code" in resp.headers["location"]
    assert "state=st1" in resp.headers["location"]


def test_exchange_code_diagnostics_without_tasks() -> None:
    client = TestClient(make_test_app())
    client.post(f"{SIM}/reset")
    ex = client.post(
        f"{WEBEX}/oauth/exchange-code",
        json={
            "authorization_code": "sim-auth-code",
            "client_id": "cid",
            "client_secret": "sec",
            "org_id": "sim-org-001",
            "redirect_uri": "http://localhost/cb",
        },
    )
    assert ex.status_code == 200
    diag = client.post(f"{WEBEX}/diagnostics")
    assert diag.status_code == 200
    assert diag.json()["connected"] is True


def test_recording_after_seed() -> None:
    client = TestClient(make_test_app())
    client.post(f"{SIM}/reset")
    client.post(
        f"{WEBEX}/oauth/exchange-code",
        json={
            "authorization_code": "sim-auth-code",
            "client_id": "cid",
            "client_secret": "sec",
            "org_id": "sim-org-001",
            "redirect_uri": "http://localhost/cb",
        },
    )
    client.post(
        f"{SIM}/seed",
        json={
            "num_tasks": 2,
            "include_recordings": True,
            "days_back": 1,
            "use_current_time": True,
        },
    )
    search = client.post(f"{WEBEX}/calls/search", json={"page": 1, "page_size": 5})
    session_id = search.json()["data"][0]["session_id"]
    assert search.json()["data"][0]["recording_available"] is True
    meta = client.get(f"{WEBEX}/calls/{session_id}/recording")
    assert meta.status_code == 200
    rec_url = meta.json()["recording_url"]
    assert rec_url
    rec_id = urlparse(rec_url).path.split("/recordings/")[-1]
    stream = client.get(f"{WEBEX}/recordings/{rec_id}/stream")
    assert stream.status_code == 200
    assert len(stream.content) > 0