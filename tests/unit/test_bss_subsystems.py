"""BSS subsystem registry, OAuth, and manifest routes."""

from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from nexus_simulator.config import BSSPluginConfig, SimulatorConfig
from nexus_simulator.factory import build_simulator
from nexus_simulator.plugins.bss_subsystems import BSS_SUBSYSTEMS, bss_subsystem
from nexus_simulator.server.app import create_app


@pytest.fixture
def client():
    sim = build_simulator(SimulatorConfig(bss=BSSPluginConfig()))
    app = create_app(sim)
    return TestClient(app)


def test_registry_has_13_bss_subsystems():
    assert len(BSS_SUBSYSTEMS) == 13
    crm = bss_subsystem("crm_customer_master")
    assert crm is not None
    assert "Customer" in crm["core_objects"]


def test_list_subsystems(client: TestClient):
    r = client.get("/api/v1/bss-simulator/subsystems")
    assert r.status_code == 200
    assert r.json()["total"] == 13


def test_oauth_direct_tokens_and_connectivity(client: TestClient):
    slug = "crm_customer_master"
    base = f"/api/v1/bss-simulator/subsystems/{slug}/oauth"
    save = client.post(
        f"{base}/save-direct-tokens",
        json={
            "client_id": "bss-sim-crm",
            "client_secret": "sim-secret",
            "access_token": "sim-access-token",
            "refresh_token": "sim-refresh-token",
        },
    )
    assert save.status_code == 200
    conn = client.get(f"{base}/connectivity")
    assert conn.status_code == 200
    assert conn.json().get("connected") is True


def test_protected_table_requires_bearer(client: TestClient):
    slug = "crm_customer_master"
    url = f"/api/v1/bss-simulator/subsystems/{slug}/tables/CRM_CUSTOMER_PROFILE"
    denied = client.get(url)
    assert denied.status_code == 401
    ok = client.get(url, headers={"Authorization": "Bearer sim-access-token"})
    assert ok.status_code in {200, 404}


def test_catalog_lists_bss_cards(client: TestClient):
    r = client.get("/api/v1/simulators")
    services = [i["service"] for i in r.json()["items"]]
    assert "bss-crm_customer_master" in services
    assert "bss" not in services