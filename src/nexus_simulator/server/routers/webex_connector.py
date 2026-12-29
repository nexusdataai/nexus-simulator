"""Mock Webex Connector API — StarHub ``webex_connector_api`` shapes for Nexus simulator."""

from __future__ import annotations

import os
from datetime import datetime
from typing import Any

from urllib.parse import urlencode, urlparse, urlunparse, parse_qsl

from fastapi import APIRouter, Depends, Header, HTTPException, Query, Request
from fastapi.responses import RedirectResponse, StreamingResponse
from pydantic import BaseModel, Field

from ...plugins.webex_connector import WebexConnectorMockService
from ...plugins.webex_connector.service import SIM_AUTH_CODE, _wxcc_api_base

router = APIRouter()

WEBEX_CONNECTOR_MOCK_AUTH = os.getenv("WEBEX_CONNECTOR_MOCK_AUTH", "true").lower() == "true"
MOCK_API_KEY = os.getenv("NEXUS_SIMULATOR_API_KEY", "")

WEBEX_BASE_URL_US = "https://api.wxcc-us1.cisco.com/v1"


class OAuthInitRequest(BaseModel):
    client_id: str
    redirect_uri: str
    scopes: str | None = Field(
        "cjp:config cjp:config_read spark-admin:recordings_read spark-admin:recordings_write spark:kms",
    )


class OAuthCallbackRequest(BaseModel):
    code: str
    state: str
    code_verifier: str
    client_id: str
    client_secret: str
    redirect_uri: str


class ExchangeCodeRequest(BaseModel):
    authorization_code: str
    client_id: str
    client_secret: str
    org_id: str
    redirect_uri: str = "https://trilogy.com"
    base_url: str | None = WEBEX_BASE_URL_US


class SaveDirectTokensRequest(BaseModel):
    client_id: str
    client_secret: str
    org_id: str
    access_token: str
    refresh_token: str
    redirect_uri: str | None = "https://trilogy.com"
    base_url: str | None = WEBEX_BASE_URL_US
    expires_at: int | None = None


class WebexConfigRequest(BaseModel):
    client_id: str
    client_secret: str
    org_id: str
    redirect_uri: str | None = "https://trilogy.com"
    base_url: str | None = "https://api.wxcc-us1.cisco.com/v1"


class SearchCallsRequest(BaseModel):
    from_date: str | None = None
    to_date: str | None = None
    page: int = Field(1, ge=1)
    page_size: int = Field(10, ge=1, le=100)
    search: str | None = None
    queue_name: str | None = None
    site_name: str | None = None
    team_name: str | None = None
    agent_name: str | None = None


def _get_wxcc(request: Request) -> Any:
    sim = getattr(request.app.state, "simulator", None)
    wxcc = getattr(sim, "wxcc", None) if sim else None
    if wxcc is None:
        raise HTTPException(
            status_code=503,
            detail="WXCC simulator plugin required for Webex connector mock",
        )
    return wxcc


def _effective_wxcc_base(requested: str | None) -> str:
    """Use public WXCC simulator URL unless caller already passed a simulator API base."""
    sim_base = _wxcc_api_base().rstrip("/")
    if not requested or not str(requested).strip():
        return sim_base
    req = str(requested).strip().rstrip("/")
    if "/api/v1/simulator" in req:
        return req
    if "cisco.com" in req.lower():
        return sim_base
    return req


def _get_mock(request: Request) -> WebexConnectorMockService:
    mock = getattr(request.app.state, "webex_connector_mock", None)
    if mock is None:
        mock = WebexConnectorMockService(_get_wxcc(request))
        request.app.state.webex_connector_mock = mock
    return mock


async def require_mock_auth(
    x_nexus_api_key: str | None = Header(None, alias="X-Nexus-Api-Key"),
) -> None:
    if WEBEX_CONNECTOR_MOCK_AUTH:
        return
    if MOCK_API_KEY and x_nexus_api_key == MOCK_API_KEY:
        return
    raise HTTPException(status_code=401, detail="X-Nexus-Api-Key required for connector mock")


def _build_diagnostics_response(
    connection_result: dict,
    tasks_result: dict,
    capture_result: dict,
    recording_result: dict,
    historical_result: dict,
) -> dict[str, Any]:
    return {
        "success": connection_result.get("connected", False),
        "connected": connection_result.get("connected", False),
        "org_accessible": connection_result.get("org_accessible", False),
        "tasks_readable": tasks_result.get("tasks_readable", False),
        "capture_api_accessible": capture_result.get("capture_api_accessible", False),
        "recordings_downloadable": recording_result.get("recordings_downloadable"),
        "historical_data_accessible": historical_result.get("historical_data_accessible", False),
        "base_url": connection_result.get("base_url", ""),
        "org_id": connection_result.get("org_id", ""),
        "task_count": tasks_result.get("task_count", 0),
        "capture_count": capture_result.get("capture_count", 0),
        "historical_call_count": historical_result.get("historical_call_count", 0),
        "message": connection_result.get("message", ""),
        "error": connection_result.get("error"),
        "status_code": connection_result.get("status_code"),
        "timestamp": datetime.utcnow().isoformat() + "Z",
        "details": {
            "connection": {
                "success": connection_result.get("connected", False),
                "message": connection_result.get("message", ""),
            },
            "tasks": {
                "success": tasks_result.get("tasks_readable", False),
                "count": tasks_result.get("task_count", 0),
                "message": tasks_result.get("message", ""),
            },
            "capture": {
                "success": capture_result.get("capture_api_accessible", False),
                "count": capture_result.get("capture_count", 0),
                "message": capture_result.get("message", ""),
            },
            "recordings": {
                "downloadable": recording_result.get("recordings_downloadable"),
                "message": recording_result.get("message", ""),
            },
            "historical": {
                "success": historical_result.get("historical_data_accessible", False),
                "call_count": historical_result.get("historical_call_count", 0),
                "period_days": historical_result.get("period_days", 365),
                "message": historical_result.get("message", ""),
            },
        },
    }


@router.get("/oauth/authorize")
async def oauth_authorize(
    client_id: str = Query(...),
    redirect_uri: str = Query(...),
    state: str = Query(...),
    scope: str | None = Query(None),
    response_type: str = Query("code"),
) -> RedirectResponse:
    """Simulated Cisco authorize — redirects with ``sim-auth-code``."""
    _ = (client_id, scope, response_type)
    parsed = urlparse(redirect_uri)
    existing = dict(parse_qsl(parsed.query))
    existing.update({"code": SIM_AUTH_CODE, "state": state})
    new_query = urlencode(existing)
    target = urlunparse(
        (parsed.scheme, parsed.netloc, parsed.path, parsed.params, new_query, parsed.fragment)
    )
    return RedirectResponse(url=target, status_code=302)


@router.post("/oauth/init", dependencies=[Depends(require_mock_auth)])
async def init_oauth_flow(request: Request, body: OAuthInitRequest) -> dict[str, Any]:
    service = _get_mock(request)
    result = service.init_oauth_flow(body.client_id, body.redirect_uri, body.scopes)
    return {
        "success": True,
        "auth_url": result["auth_url"],
        "state": result["state"],
        "code_verifier": result["code_verifier"],
        "message": "Open auth_url in browser to authorize (simulated)",
    }


@router.post("/oauth/callback", dependencies=[Depends(require_mock_auth)])
async def oauth_callback(request: Request, body: OAuthCallbackRequest) -> dict[str, Any]:
    service = _get_mock(request)
    try:
        token_result = service.complete_oauth_flow(
            code=body.code,
            state=body.state,
            code_verifier=body.code_verifier,
            client_id=body.client_id,
            client_secret=body.client_secret,
            redirect_uri=body.redirect_uri,
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail={"error": "OAuth callback failed", "message": str(e)}) from e
    return {
        "success": True,
        "tokens_saved": True,
        "expires_in": token_result["expires_in"],
        "scope": token_result["scope"],
        "message": "OAuth completed successfully (simulated)",
        "timestamp": datetime.utcnow().isoformat() + "Z",
    }


@router.post("/oauth/exchange-code", dependencies=[Depends(require_mock_auth)])
async def exchange_authorization_code(request: Request, body: ExchangeCodeRequest) -> dict[str, Any]:
    service = _get_mock(request)
    try:
        token_result = service.exchange_authorization_code(
            code=body.authorization_code,
            client_id=body.client_id,
            client_secret=body.client_secret,
            redirect_uri=body.redirect_uri,
        )
    except ValueError as e:
        raise HTTPException(
            status_code=400,
            detail={"error": "Token exchange failed", "message": str(e)},
        ) from e
    effective_base = _effective_wxcc_base(body.base_url)
    service.save_webex_config(
        client_id=body.client_id,
        client_secret=body.client_secret,
        org_id=body.org_id,
        redirect_uri=body.redirect_uri,
        base_url=effective_base,
    )
    return {
        "success": True,
        "config_saved": True,
        "tokens_saved": True,
        "expires_in": token_result["expires_in"],
        "scope": token_result["scope"],
        "message": "Webex connected successfully (simulated)",
        "timestamp": datetime.utcnow().isoformat() + "Z",
    }


@router.post("/oauth/save-direct-tokens", dependencies=[Depends(require_mock_auth)])
async def save_direct_tokens(request: Request, body: SaveDirectTokensRequest) -> dict[str, Any]:
    service = _get_mock(request)
    service.save_direct_tokens(
        client_id=body.client_id,
        client_secret=body.client_secret,
        org_id=body.org_id,
        access_token=body.access_token,
        refresh_token=body.refresh_token,
        redirect_uri=body.redirect_uri,
        base_url=_effective_wxcc_base(body.base_url),
        expires_at=body.expires_at,
    )
    return {
        "success": True,
        "config_saved": True,
        "tokens_saved": True,
        "message": "Webex connected successfully (simulated)",
        "timestamp": datetime.utcnow().isoformat() + "Z",
    }


@router.get("/config", dependencies=[Depends(require_mock_auth)])
async def get_webex_config(request: Request) -> dict[str, Any]:
    service = _get_mock(request)
    config = service.get_webex_config()
    return {
        "success": True,
        "config": config,
        "timestamp": datetime.utcnow().isoformat() + "Z",
    }


@router.put("/config", dependencies=[Depends(require_mock_auth)])
async def update_webex_config(request: Request, body: WebexConfigRequest) -> dict[str, Any]:
    service = _get_mock(request)
    result = service.save_webex_config(
        client_id=body.client_id,
        client_secret=body.client_secret,
        org_id=body.org_id,
        redirect_uri=body.redirect_uri,
        base_url=body.base_url,
    )
    return {
        "success": True,
        "config_saved": result["success"],
        "message": result["message"],
        "timestamp": datetime.utcnow().isoformat() + "Z",
    }


@router.delete("/config", dependencies=[Depends(require_mock_auth)])
async def delete_webex_config(request: Request) -> dict[str, Any]:
    service = _get_mock(request)
    result = service.delete_webex_config()
    return {
        "success": True,
        "message": result["message"],
        "timestamp": datetime.utcnow().isoformat() + "Z",
    }


@router.post("/diagnostics", dependencies=[Depends(require_mock_auth)])
async def run_diagnostics(request: Request) -> dict[str, Any]:
    service = _get_mock(request)
    await service.ensure_sample_connected()
    default_fail = {
        "connected": False,
        "org_accessible": False,
        "message": "",
        "error": None,
        "base_url": "",
        "org_id": "",
        "status_code": None,
    }
    default_tasks = {"tasks_readable": False, "task_count": 0, "message": ""}
    default_capture = {"capture_api_accessible": False, "capture_count": 0, "message": ""}
    default_recording = {"recordings_downloadable": None, "message": ""}
    default_historical = {
        "historical_data_accessible": False,
        "historical_call_count": 0,
        "period_days": 365,
        "message": "",
    }
    connection_result = await service.test_connection()
    tasks_result = default_tasks.copy()
    capture_result = default_capture.copy()
    recording_result = default_recording.copy()
    historical_result = default_historical.copy()
    if connection_result.get("connected"):
        tasks_result = await service.test_tasks_query()
        capture_result = await service.test_capture_api()
        recording_result = await service.test_recording_download()
        historical_result = await service.test_historical_data()
    return _build_diagnostics_response(
        connection_result,
        tasks_result,
        capture_result,
        recording_result,
        historical_result,
    )


@router.post("/calls/search", dependencies=[Depends(require_mock_auth)])
async def search_calls(request: Request, body: SearchCallsRequest) -> dict[str, Any]:
    service = _get_mock(request)
    result = await service.search_calls(
        from_date=body.from_date,
        to_date=body.to_date,
        page=body.page,
        page_size=body.page_size,
        search=body.search,
        queue_name=body.queue_name,
        site_name=body.site_name,
        team_name=body.team_name,
        agent_name=body.agent_name,
    )
    return {
        "success": True,
        "data": result.get("data", []),
        "pagination": result.get("pagination", {}),
        "graphql_query": result.get("graphql_query", ""),
        "timestamp": datetime.utcnow().isoformat() + "Z",
    }


@router.get("/calls/{session_id}/recording", dependencies=[Depends(require_mock_auth)])
async def get_call_recording(request: Request, session_id: str) -> dict[str, Any]:
    service = _get_mock(request)
    result = await service.get_recording_url_for_session(session_id)
    return {
        "success": result.get("success", False),
        "recording_url": result.get("recording_url"),
        "recording_urls": result.get("recording_urls", []),
        "file_name": result.get("file_name"),
        "message": result.get("message", ""),
        "timestamp": datetime.utcnow().isoformat() + "Z",
    }


@router.get("/recordings/{recording_id}/stream")
async def stream_recording(request: Request, recording_id: str) -> StreamingResponse:
    """Proxy recording bytes from the WXCC plugin (browser-friendly path)."""
    wxcc = _get_wxcc(request)
    content, content_type = await wxcc.get_recording_stream(recording_id)
    if content is None:
        raise HTTPException(status_code=404, detail="Recording not found")
    media = content_type or "audio/wav"
    return StreamingResponse(iter([content]), media_type=media)