"""Resolve public WXCC / Webex connector URLs for status and recording links."""

from __future__ import annotations

import os
from urllib.parse import urlparse


def resolve_simulator_public_urls() -> dict[str, str]:
    """
    Build operator-facing URLs from environment.

    WXCC_SIMULATOR_PUBLIC_URL — browser-reachable API base (…/api/v1/simulator).
    WXCC_SIMULATOR_BASE_URL — fallback when public URL unset.
    NEXUS_SIMULATOR_PUBLIC_ORIGIN — scheme+host override for webex mock + OAuth links.
    """
    api_base = (
        os.getenv("WXCC_SIMULATOR_PUBLIC_URL")
        or os.getenv("WXCC_SIMULATOR_BASE_URL")
        or "http://localhost:8000/api/v1/simulator"
    ).rstrip("/")

    origin = (os.getenv("NEXUS_SIMULATOR_PUBLIC_ORIGIN") or "").rstrip("/")
    if not origin:
        parsed = urlparse(api_base)
        if parsed.scheme and parsed.netloc:
            origin = f"{parsed.scheme}://{parsed.netloc}"
        else:
            origin = "http://localhost:8000"

    webex_connector = f"{origin}/api/v1/webex"

    return {
        "api_base_url": api_base,
        "webex_connector_url": webex_connector,
        "public_origin": origin,
    }