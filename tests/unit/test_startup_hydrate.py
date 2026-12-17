"""Startup hydration must not seed on-demand plugins."""

from __future__ import annotations

from types import SimpleNamespace
from unittest.mock import AsyncMock

from fastapi.testclient import TestClient

from nexus_simulator.server.app import create_app


def test_startup_seeds_self_seeding_plugins_but_not_wxcc() -> None:
    plugins = {
        name: SimpleNamespace(loaded=False, seed_data=AsyncMock())
        for name in ("sfdc", "wxcc")
    }
    registry = SimpleNamespace(all=lambda: plugins, get=plugins.get)

    with TestClient(create_app(SimpleNamespace(registry=registry))):
        pass

    plugins["sfdc"].seed_data.assert_awaited_once_with()
    plugins["wxcc"].seed_data.assert_not_called()
