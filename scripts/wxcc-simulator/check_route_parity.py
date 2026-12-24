#!/usr/bin/env python3
"""Compare WXCC simulator HTTP routes: Revup/StarHub vs nexus-simulator.

Exits 0 when method+path sets match. Use in CI when touching wxcc routers.
"""

from __future__ import annotations

import re
import sys
from pathlib import Path

ROUTE_RE = re.compile(
    r'@router\.(get|post|put|delete|patch)\(\s*["\']([^"\']+)["\']',
    re.IGNORECASE,
)

REPO = Path(__file__).resolve().parents[2]
NEXUS_ROOT = REPO.parent

SOURCES = [
    (
        "revup",
        NEXUS_ROOT / "nexus-telco-revup/backend/src/apis/wxcc_simulator_api.py",
    ),
    (
        "simulator",
        REPO / "src/nexus_simulator/server/routers/wxcc.py",
    ),
]


def extract_routes(path: Path) -> set[tuple[str, str]]:
    if not path.is_file():
        raise FileNotFoundError(path)
    text = path.read_text(encoding="utf-8")
    return {(m.group(1).upper(), m.group(2)) for m in ROUTE_RE.finditer(text)}


def main() -> int:
    routes: dict[str, set[tuple[str, str]]] = {}
    for name, path in SOURCES:
        routes[name] = extract_routes(path)
        print(f"{name}: {len(routes[name])} routes from {path.relative_to(NEXUS_ROOT)}")

    revup = routes["revup"]
    sim = routes["simulator"]
    only_revup = sorted(revup - sim)
    only_sim = sorted(sim - revup)

    if only_revup:
        print("\nOnly in revup:")
        for method, p in only_revup:
            print(f"  {method} {p}")

    if only_sim:
        print("\nOnly in simulator:")
        for method, p in only_sim:
            print(f"  {method} {p}")

    if only_revup or only_sim:
        return 1

    print("\nOK: WXCC simulator route parity")
    return 0


if __name__ == "__main__":
    sys.exit(main())