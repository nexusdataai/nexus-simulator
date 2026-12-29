"""In-memory Webex Connector mock backed by WXCC simulator task/recording data."""

from __future__ import annotations

import os
import secrets
import time
from datetime import datetime, timezone
from typing import Any
from urllib.parse import urlencode

from ..wxcc.public_urls import resolve_simulator_public_urls

DEFAULT_ORG = os.getenv("WXCC_SIM_ORG_ID", "sim-org-001")
SIM_AUTH_CODE = "sim-auth-code"


def _wxcc_api_base() -> str:
    return resolve_simulator_public_urls()["api_base_url"]


def _webex_public_base() -> str:
    return resolve_simulator_public_urls()["webex_connector_url"]


class WebexConnectorMockService:
    """Simulates Revup ``WebexConnectorService`` without Cisco or AWS."""

    def __init__(self, wxcc: Any) -> None:
        self._wxcc = wxcc
        self._oauth_states: dict[str, dict[str, str]] = {}
        self._config: dict[str, str] = {
            "client_id": "simulator-client",
            "org_id": getattr(wxcc, "org_id", None) or DEFAULT_ORG,
            "redirect_uri": "http://localhost/callback",
            "base_url": _wxcc_api_base(),
            "configured": False,
        }
        self._tokens: dict[str, Any] = {
            "access_token": "",
            "refresh_token": "",
            "expires_at": 0,
        }
        self._connected = False

    @property
    def connected(self) -> bool:
        return self._connected

    def init_oauth_flow(
        self, client_id: str, redirect_uri: str, scopes: str | None = None
    ) -> dict[str, str]:
        state = secrets.token_urlsafe(16)
        verifier = secrets.token_urlsafe(32)
        self._oauth_states[state] = {
            "code_verifier": verifier,
            "client_id": client_id,
            "redirect_uri": redirect_uri,
        }
        params = {
            "client_id": client_id,
            "response_type": "code",
            "redirect_uri": redirect_uri,
            "state": state,
            "scope": scopes or "spark:all",
        }
        auth_url = f"{_webex_public_base()}/oauth/authorize?{urlencode(params)}"
        return {"auth_url": auth_url, "state": state, "code_verifier": verifier}

    def complete_oauth_flow(
        self,
        code: str,
        state: str,
        code_verifier: str,
        client_id: str,
        client_secret: str,
        redirect_uri: str,
    ) -> dict[str, Any]:
        if state not in self._oauth_states:
            raise ValueError("Invalid OAuth state")
        now = int(time.time())
        self._connected = True
        self._config.update(
            {
                "client_id": client_id,
                "redirect_uri": redirect_uri,
                "configured": True,
            }
        )
        self._tokens = {
            "access_token": f"sim-access-{secrets.token_hex(8)}",
            "refresh_token": f"sim-refresh-{secrets.token_hex(8)}",
            "expires_at": now + 3600,
        }
        return {
            "success": True,
            "access_token": self._tokens["access_token"],
            "refresh_token": self._tokens["refresh_token"],
            "expires_at": self._tokens["expires_at"],
            "expires_in": 3600,
            "scope": "simulated",
        }

    def exchange_authorization_code(
        self,
        code: str,
        client_id: str,
        client_secret: str,
        redirect_uri: str,
    ) -> dict[str, Any]:
        if not (code or "").strip():
            raise ValueError("Authorization code is required")
        now = int(time.time())
        self._connected = True
        self._config.update(
            {"client_id": client_id, "redirect_uri": redirect_uri, "configured": True}
        )
        self._tokens = {
            "access_token": f"sim-access-{secrets.token_hex(8)}",
            "refresh_token": f"sim-refresh-{secrets.token_hex(8)}",
            "expires_at": now + 3600,
        }
        return {
            "success": True,
            "access_token": self._tokens["access_token"],
            "refresh_token": self._tokens["refresh_token"],
            "expires_at": self._tokens["expires_at"],
            "expires_in": 3600,
            "scope": "simulated",
        }

    def save_direct_tokens(
        self,
        client_id: str,
        client_secret: str,
        org_id: str,
        access_token: str,
        refresh_token: str,
        redirect_uri: str | None = None,
        base_url: str | None = None,
        expires_at: int | None = None,
    ) -> None:
        now = int(time.time())
        self._connected = True
        self._config.update(
            {
                "client_id": client_id,
                "org_id": org_id,
                "redirect_uri": redirect_uri or self._config["redirect_uri"],
                "base_url": base_url or self._config["base_url"],
                "configured": True,
            }
        )
        self._tokens = {
            "access_token": access_token,
            "refresh_token": refresh_token,
            "expires_at": expires_at or (now + 3600),
        }

    def get_webex_config(self) -> dict[str, Any]:
        client_id = self._config.get("client_id", "")
        return {
            "client_id": client_id,
            "org_id": self._config.get("org_id", DEFAULT_ORG),
            "redirect_uri": self._config.get("redirect_uri", ""),
            "base_url": self._config.get("base_url", _wxcc_api_base()),
            "configured": self._config.get("configured", False),
            "has_tokens": bool(self._tokens.get("access_token")),
            "has_credentials": bool(client_id),
            "simulator_mode": True,
        }

    def save_webex_config(
        self,
        client_id: str,
        client_secret: str,
        org_id: str,
        redirect_uri: str | None = None,
        base_url: str | None = None,
    ) -> dict[str, Any]:
        self._config.update(
            {
                "client_id": client_id,
                "org_id": org_id,
                "redirect_uri": redirect_uri or self._config["redirect_uri"],
                "base_url": base_url or self._config["base_url"],
                "configured": True,
            }
        )
        return {"success": True, "message": "Webex configuration saved (simulated)"}

    def delete_webex_config(self) -> dict[str, Any]:
        self._connected = False
        self._config["configured"] = False
        self._tokens = {"access_token": "", "refresh_token": "", "expires_at": 0}
        return {"success": True, "message": "Webex configuration cleared (simulated)"}

    async def test_connection(self) -> dict[str, Any]:
        try:
            await self._wxcc.get_status()
        except Exception:
            pass
        has_tokens = bool(self._tokens.get("access_token"))
        configured = self._config.get("configured", False)
        self._connected = configured or has_tokens or self._connected
        return {
            "connected": self._connected,
            "org_accessible": True,
            "message": "Simulated Webex connector",
            "base_url": self._config.get("base_url", _wxcc_api_base()),
            "org_id": self._config.get("org_id", DEFAULT_ORG),
            "error": None,
            "status_code": 200,
        }

    async def test_tasks_query(self) -> dict[str, Any]:
        readable = self._connected or self._config.get("configured", False)
        try:
            tasks = await self._wxcc.get_tasks(org_id=self._config.get("org_id"))
            count = len(tasks.data) if tasks else 0
            return {
                "tasks_readable": readable,
                "task_count": count,
                "message": f"{count} tasks visible via simulator",
            }
        except Exception as exc:
            return {
                "tasks_readable": readable,
                "task_count": 0,
                "message": f"Tasks API unavailable: {exc}",
            }

    async def test_capture_api(self) -> dict[str, Any]:
        try:
            tasks = await self._wxcc.get_tasks(org_id=self._config.get("org_id"), page_size=1)
        except Exception as exc:
            return {
                "capture_api_accessible": False,
                "capture_count": 0,
                "message": str(exc),
            }
        if not tasks.data:
            return {
                "capture_api_accessible": True,
                "capture_count": 0,
                "message": "No tasks to query captures for",
            }
        task_id = tasks.data[0].id
        caps = await self._wxcc.get_captures([task_id])
        rec_count = sum(len(tr.recording) for tr in (caps.data or []))
        return {
            "capture_api_accessible": True,
            "capture_count": rec_count,
            "message": f"Captures returned for task {task_id[:12]}",
        }

    async def test_recording_download(self) -> dict[str, Any]:
        try:
            tasks = await self._wxcc.get_tasks(org_id=self._config.get("org_id"), page_size=1)
        except Exception as exc:
            return {"recordings_downloadable": False, "message": str(exc)}
        if not tasks.data:
            return {
                "recordings_downloadable": False,
                "message": "No tasks with recordings",
            }
        task_id = tasks.data[0].id
        caps = await self._wxcc.get_captures([task_id])
        if not caps.data or not caps.data[0].recording:
            return {
                "recordings_downloadable": False,
                "message": "No recordings on sample task",
            }
        rec_id = caps.data[0].recording[0].id
        try:
            content, _ = await self._wxcc.get_recording_stream(rec_id)
        except Exception as exc:
            return {"recordings_downloadable": False, "message": str(exc)}
        ok = content is not None and len(content) > 0
        return {
            "recordings_downloadable": ok,
            "message": "Recording stream OK" if ok else "Recording empty",
        }

    async def test_historical_data(self) -> dict[str, Any]:
        try:
            status = await self._wxcc.get_status()
            count = int(getattr(status, "task_count", 0) or 0)
        except Exception as exc:
            return {
                "historical_data_accessible": self._connected,
                "historical_call_count": 0,
                "period_days": 365,
                "message": str(exc),
            }
        return {
            "historical_data_accessible": True,
            "historical_call_count": count,
            "period_days": 365,
            "message": f"{count} historical tasks in simulator",
        }

    @staticmethod
    def _date_bound_ms(value: str | None, *, end_of_day: bool) -> int | None:
        if not value or not value.strip():
            return None
        try:
            day = datetime.strptime(value.strip()[:10], "%Y-%m-%d").replace(tzinfo=timezone.utc)
            if end_of_day:
                ts = day.replace(hour=23, minute=59, second=59).timestamp()
            else:
                ts = day.timestamp()
            return int(ts * 1000)
        except ValueError:
            return None

    @staticmethod
    def _format_call_datetime(created_time: int | None) -> str:
        if not created_time:
            return ""
        try:
            ts_sec = created_time / 1000 if created_time > 1_000_000_000_000 else created_time
            return datetime.fromtimestamp(ts_sec, tz=timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")
        except (TypeError, ValueError, OSError):
            return ""

    async def search_calls(
        self,
        from_date: str | None = None,
        to_date: str | None = None,
        page: int = 1,
        page_size: int = 10,
        search: str | None = None,
        queue_name: str | None = None,
        site_name: str | None = None,
        team_name: str | None = None,
        agent_name: str | None = None,
    ) -> dict[str, Any]:
        _ = (site_name, team_name)
        from_ms = self._date_bound_ms(from_date, end_of_day=False)
        to_ms = self._date_bound_ms(to_date, end_of_day=True)
        tasks_resp = await self._wxcc.get_tasks(
            org_id=self._config.get("org_id"), page_size=500
        )
        calls: list[dict[str, Any]] = []
        for task in tasks_resp.data:
            attrs = task.attributes
            origin = attrs.origin or attrs.ani or ""
            dest = attrs.destination or attrs.dnis or ""
            qname = attrs.queueName or ""
            agent = attrs.agentName or ""
            if queue_name and qname != queue_name:
                continue
            if agent_name and agent != agent_name:
                continue
            created = task.createdTime or 0
            if from_ms is not None and created < from_ms:
                continue
            if to_ms is not None and created > to_ms:
                continue
            ended = task.lastUpdatedTime or created
            duration_s = max(0, (ended - created) // 1000) if ended and created else 0
            h, rem = divmod(duration_s, 3600)
            m, s = divmod(rem, 60)
            calls.append(
                {
                    "session_id": task.id,
                    "queue": qname,
                    "site": "",
                    "team": "",
                    "agent": agent,
                    "ani": origin,
                    "dnis": dest,
                    "call_datetime": self._format_call_datetime(created),
                    "duration": f"{h:02d}:{m:02d}:{s:02d}",
                    "wrap_up_codes": attrs.wrapUpCode or "",
                    "direction": str(attrs.direction or ""),
                    "status": str(attrs.status or ""),
                    "created_time": created,
                    "ended_time": ended,
                    "recording_available": False,
                    "recording_count": 0,
                }
            )
        if search:
            term = search.lower()
            calls = [
                c
                for c in calls
                if term in c["session_id"].lower()
                or term in (c["ani"] or "").lower()
                or term in (c["dnis"] or "").lower()
                or term in (c["agent"] or "").lower()
            ]
        total = len(calls)
        total_pages = max(1, (total + page_size - 1) // page_size) if total else 1
        start = (page - 1) * page_size
        page_items = calls[start : start + page_size]
        page_ids = [c["session_id"] for c in page_items]
        rec_counts: dict[str, int] = {}
        if page_ids:
            caps = await self._wxcc.get_captures(page_ids)
            for tr in caps.data or []:
                rec_counts[tr.taskId] = len(tr.recording or [])
            for row in page_items:
                rc = rec_counts.get(row["session_id"], 0)
                row["recording_count"] = rc
                row["recording_available"] = rc > 0
        return {
            "success": True,
            "data": page_items,
            "pagination": {
                "page": page,
                "page_size": page_size,
                "total": total,
                "total_pages": total_pages,
            },
            "graphql_query": "/* simulated — backed by WXCC plugin */",
        }

    async def get_recording_url_for_session(self, session_id: str) -> dict[str, Any]:
        caps = await self._wxcc.get_captures([session_id])
        if not caps.data or not caps.data[0].recording:
            return {
                "success": True,
                "message": "No recording found for this session",
                "recording_url": None,
                "recording_urls": [],
                "file_name": None,
            }
        rec = caps.data[0].recording[0]
        wxcc_url = f"{_wxcc_api_base()}/recordings/{rec.id}"
        stream_url = f"{_webex_public_base()}/recordings/{rec.id}/stream"
        fname = rec.attributes.fileName if rec.attributes else f"{rec.id}.wav"
        return {
            "success": True,
            "message": "Recording URL (simulator stream)",
            "recording_url": wxcc_url,
            "recording_urls": [wxcc_url, stream_url],
            "file_name": fname,
        }

    async def ensure_sample_connected(self) -> None:
        """Mark connected when WXCC has data (for diagnostics without OAuth)."""
        status = await self._wxcc.get_status()
        if getattr(status, "task_count", 0) or getattr(status, "enabled", False):
            self._connected = True
            self._config["configured"] = True