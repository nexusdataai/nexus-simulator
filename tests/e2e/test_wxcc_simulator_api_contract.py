"""HTTP contract tests for WXCC simulator routes (/api/v1/simulator)."""

from __future__ import annotations

import os

import pytest
from fastapi.testclient import TestClient

from nexus_simulator.testing import make_test_app

SIM_TOKEN = os.getenv("WXCC_SIM_TOKEN", "test-token-12345")
PREFIX = "/api/v1/simulator"
AUTH = {"Authorization": f"Bearer {SIM_TOKEN}"}


@pytest.fixture
def client() -> TestClient:
    return TestClient(make_test_app())


def test_health_and_status(client: TestClient) -> None:
    h = client.get(f"{PREFIX}/health")
    assert h.status_code == 200
    assert "status" in h.json()

    s = client.get(f"{PREFIX}/status")
    assert s.status_code == 200
    body = s.json()
    assert body["org_id"] == "sim-org-001"


def test_seed_tasks_captures_recording_flow(client: TestClient) -> None:
    client.post(f"{PREFIX}/reset")
    seed = client.post(
        f"{PREFIX}/seed",
        json={
            "num_tasks": 2,
            "include_recordings": True,
            "days_back": 1,
            "use_current_time": True,
        },
    )
    assert seed.status_code == 200, seed.text

    tasks = client.get(f"{PREFIX}/tasks", params={"pageSize": 10, "orgId": "sim-org-001"})
    assert tasks.status_code == 200
    data = tasks.json().get("data", [])
    assert len(data) >= 2

    task_id = data[0]["id"]
    caps = client.post(
        f"{PREFIX}/captures/query",
        json={"query": {"taskIds": [task_id]}},
        headers=AUTH,
    )
    assert caps.status_code == 200, caps.text
    recordings = caps.json().get("data", [])
    assert recordings
    rec_id = recordings[0]["recording"][0]["id"]

    stream = client.get(f"{PREFIX}/recordings/{rec_id}")
    assert stream.status_code == 200
    assert stream.content


def test_captures_requires_bearer(client: TestClient) -> None:
    r = client.post(f"{PREFIX}/captures/query", json={"query": {"taskIds": ["x"]}})
    assert r.status_code == 422


def test_admin_tasks_pagination(client: TestClient) -> None:
    r = client.get(f"{PREFIX}/admin/tasks", params={"pageSize": 5})
    assert r.status_code == 200
    body = r.json()
    assert "tasks" in body
    assert body["pageSize"] == 5


def test_sample_recordings_rejects_bad_extension(client: TestClient) -> None:
    r = client.post(
        f"{PREFIX}/sample-recordings",
        files={"file": ("bad.txt", b"hello", "text/plain")},
    )
    assert r.status_code == 400