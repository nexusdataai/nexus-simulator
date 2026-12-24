"""E2E fixtures — keep WXCC plugin on in-memory storage."""

from __future__ import annotations

import os

import pytest


@pytest.fixture(autouse=True)
def _in_memory_wxcc_env(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("AWS_PROFILE", raising=False)
    monkeypatch.delenv("WXCC_SIMULATOR_BUCKET", raising=False)
    monkeypatch.delenv("S3_RECORDINGS_BUCKET", raising=False)
    monkeypatch.setenv("WXCC_SIMULATOR_ENABLED", "true")
    monkeypatch.setenv("WXCC_SIM_TOKEN", "test-token-12345")