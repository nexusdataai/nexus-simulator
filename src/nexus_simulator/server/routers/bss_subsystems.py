"""Per-atlas-slug BSS simulator routes: manifest, filtered backbone, OAuth, data reads."""

from __future__ import annotations

import os
from typing import Any

from fastapi import APIRouter, Depends, Header, HTTPException, Query, Request
from fastapi.responses import JSONResponse, PlainTextResponse, RedirectResponse
from pydantic import BaseModel, Field

from nexus_simulator.plugins.bss_oauth import BssOAuthService, SIM_ACCESS_TOKEN
from nexus_simulator.plugins.bss_subsystems import (
    BSS_GROUP_LABELS,
    BSS_SUBSYSTEMS,
    bss_subsystem,
)

BSS_OAUTH_ADMIN = os.getenv("BSS_SIMULATOR_OAUTH_ADMIN", "true").lower() == "true"
MOCK_API_KEY = os.getenv("NEXUS_SIMULATOR_API_KEY", "")

router = APIRouter(prefix="/subsystems", tags=["BSS Subsystems"])


def _bss_svc(request: Request):
    sim = getattr(request.app.state, "simulator", None)
    if sim is None:
        raise HTTPException(status_code=503, detail="simulator not initialised")
    svc = getattr(sim, "bss", None) or sim.registry.get("bss")
    if svc is None:
        raise HTTPException(status_code=503, detail="bss simulator not configured")
    return svc


def _oauth_registry(request: Request) -> dict[str, BssOAuthService]:
    reg = getattr(request.app.state, "bss_oauth", None)
    if reg is None:
        reg = {}
        request.app.state.bss_oauth = reg
    return reg


def _oauth_for(request: Request, slug: str) -> BssOAuthService:
    meta = bss_subsystem(slug)
    if not meta:
        raise HTTPException(status_code=404, detail=f"unknown bss slug: {slug}")
    reg = _oauth_registry(request)
    if slug not in reg:
        reg[slug] = BssOAuthService(
            slug,
            scopes=list(meta.get("scopes") or []),
            vendor_family=str(meta.get("vendor_family") or "salesforce"),
        )
    return reg[slug]


async def require_bss_bearer(
    request: Request,
    slug: str,
    authorization: str | None = Header(None),
) -> None:
    token = None
    if authorization and authorization.lower().startswith("bearer "):
        token = authorization[7:].strip()
    oauth = _oauth_for(request, slug)
    if oauth.validate_bearer(token):
        return
    if token == SIM_ACCESS_TOKEN:
        return
    raise HTTPException(status_code=401, detail="Bearer token required (save direct tokens or complete OAuth)")


async def optional_bss_admin(
    x_nexus_api_key: str | None = Header(None, alias="X-Nexus-Api-Key"),
) -> None:
    if BSS_OAUTH_ADMIN:
        return
    if MOCK_API_KEY and x_nexus_api_key == MOCK_API_KEY:
        return
    raise HTTPException(status_code=401, detail="X-Nexus-Api-Key required")


def _filter_summary(summary: dict[str, Any], system_key: str) -> dict[str, Any]:
    out = dict(summary)
    for key in ("tables", "files", "apis", "streams"):
        rows = out.get(key) or []
        out[key] = [r for r in rows if str(r.get("system_key") or "") == system_key]
    return out


@router.get("")
async def list_subsystems():
    items = []
    for e in BSS_SUBSYSTEMS:
        items.append(
            {
                "slug": e["slug"],
                "name": e["name"],
                "short": e["short"],
                "group": e["group"],
                "group_label": BSS_GROUP_LABELS.get(e["group"], e["group"]),
                "vendor_product": e["vendor_product"],
                "surfaces": e["surfaces"],
                "core_objects": e["core_objects"],
                "system_key": e["system_key"],
            }
        )
    return {"total": len(items), "items": items}


@router.get("/{slug}/manifest")
async def subsystem_manifest(slug: str, request: Request):
    meta = bss_subsystem(slug)
    if not meta:
        raise HTTPException(status_code=404, detail=f"unknown bss slug: {slug}")
    svc = _bss_svc(request)
    sk = meta["system_key"]
    manifest: dict[str, Any] = {
        "slug": slug,
        "system_key": sk,
        "core_objects": meta["core_objects"],
        "surfaces": meta["surfaces"],
        "vendor_product": meta["vendor_product"],
        "scopes": meta["scopes"],
    }
    if hasattr(svc, "get_backbone_summary"):
        summary = await svc.get_backbone_summary()
        manifest["artifacts"] = _filter_summary(summary, sk)
        manifest["loaded"] = bool(summary.get("run_id"))
    else:
        manifest["artifacts"] = {}
        manifest["loaded"] = False
    return manifest


class OAuthInitBody(BaseModel):
    client_id: str = Field(default="salesforce-simulator-client")
    redirect_uri: str = "http://localhost/callback"
    scope: str | None = None


class ExchangeCodeBody(BaseModel):
    authorization_code: str
    client_id: str
    client_secret: str = "sim-secret"
    redirect_uri: str = "http://localhost/callback"


class SaveDirectTokensBody(BaseModel):
    client_id: str = "salesforce-simulator-client"
    client_secret: str = "sim-secret"
    access_token: str = "sim-access-token"
    refresh_token: str = "sim-refresh-token"
    redirect_uri: str | None = "http://localhost/callback"


class TokenBody(BaseModel):
    grant_type: str
    code: str | None = None
    refresh_token: str | None = None
    client_id: str | None = None
    client_secret: str | None = None
    redirect_uri: str | None = None


def _mount_oauth(slug: str) -> APIRouter:
    r = APIRouter(prefix=f"/{slug}/oauth", tags=[f"BSS OAuth ({slug})"])

    @r.get("/authorize")
    async def oauth_authorize(
        request: Request,
        client_id: str = Query(...),
        redirect_uri: str = Query(...),
        state: str = Query(...),
        scope: str | None = Query(None),
    ):
        oauth = _oauth_for(request, slug)
        url = oauth.authorize_redirect(client_id, redirect_uri, state, scope)
        return RedirectResponse(url)

    @r.post("/init", dependencies=[Depends(optional_bss_admin)])
    async def oauth_init(request: Request, body: OAuthInitBody):
        oauth = _oauth_for(request, slug)
        return oauth.init_oauth_flow(body.client_id, body.redirect_uri, body.scope)

    @r.post("/exchange-code", dependencies=[Depends(optional_bss_admin)])
    async def oauth_exchange(request: Request, body: ExchangeCodeBody):
        oauth = _oauth_for(request, slug)
        try:
            return oauth.exchange_code(
                body.authorization_code,
                body.client_id,
                body.client_secret,
                body.redirect_uri,
            )
        except ValueError as e:
            raise HTTPException(status_code=400, detail=str(e)) from e

    @r.post("/token")
    async def oauth_token(request: Request, body: TokenBody):
        oauth = _oauth_for(request, slug)
        try:
            return oauth.token_from_grant(
                body.grant_type,
                code=body.code,
                refresh_token=body.refresh_token,
                client_id=body.client_id,
                client_secret=body.client_secret,
                redirect_uri=body.redirect_uri,
            )
        except ValueError as e:
            raise HTTPException(status_code=400, detail=str(e)) from e

    @r.post("/save-direct-tokens", dependencies=[Depends(optional_bss_admin)])
    async def save_direct_tokens(request: Request, body: SaveDirectTokensBody):
        oauth = _oauth_for(request, slug)
        return oauth.save_direct_tokens(
            body.client_id,
            body.client_secret,
            body.access_token,
            body.refresh_token,
            body.redirect_uri,
        )

    @r.get("/connectivity", dependencies=[Depends(optional_bss_admin)])
    async def oauth_connectivity(request: Request):
        meta = bss_subsystem(slug)
        oauth = _oauth_for(request, slug)
        svc = _bss_svc(request)
        sk = meta["system_key"] if meta else ""
        tables = files = streams = 0
        if hasattr(svc, "get_backbone_summary"):
            summary = await svc.get_backbone_summary()
            filt = _filter_summary(summary, sk)
            tables = len(filt.get("tables") or [])
            files = len(filt.get("files") or [])
            streams = len(filt.get("streams") or [])
        return {
            "connected": oauth.connected,
            "slug": slug,
            "scopes": meta.get("scopes") if meta else [],
            "artifact_counts": {"tables": tables, "files": files, "streams": streams},
            "seeded": tables + files + streams > 0,
        }

    @r.delete("/revoke", dependencies=[Depends(optional_bss_admin)])
    async def oauth_revoke(request: Request):
        _oauth_for(request, slug).revoke()
        return {"success": True}

    return r


for _slug in [e["slug"] for e in BSS_SUBSYSTEMS]:
    router.include_router(_mount_oauth(_slug))


@router.get("/{slug}/tables/{table_name}")
async def subsystem_table(
    slug: str,
    table_name: str,
    request: Request,
    authorization: str | None = Header(None),
    limit: int = Query(50, ge=1, le=500),
):
    await require_bss_bearer(request, slug, authorization)
    meta = bss_subsystem(slug)
    if not meta:
        raise HTTPException(status_code=404, detail="unknown slug")
    svc = _bss_svc(request)
    summary = await svc.get_backbone_summary()
    sk = meta["system_key"]
    match = None
    for t in summary.get("tables") or []:
        if str(t.get("system_key") or "") == sk and str(t.get("table") or "") == table_name:
            match = t
            break
    if not match:
        raise HTTPException(status_code=404, detail="table not found for subsystem")
    schema = match.get("schema") or "telco_atlas_bss"
    page = await svc.get_object_records(schema, table_name, limit, 0)
    return {"schema": schema, "table": table_name, "rows": page.get("records") or [], "system_key": sk}


@router.get("/{slug}/files/{file_path:path}")
async def subsystem_file(
    slug: str,
    file_path: str,
    request: Request,
    authorization: str | None = Header(None),
):
    await require_bss_bearer(request, slug, authorization)
    meta = bss_subsystem(slug)
    if not meta:
        raise HTTPException(status_code=404, detail="unknown slug")
    svc = _bss_svc(request)
    content = await svc.read_backbone_file(file_path)
    if content is None:
        raise HTTPException(status_code=404, detail="file not found")
    return PlainTextResponse(content)


@router.get("/{slug}/streams/{topic}/sample")
async def subsystem_stream_sample(
    slug: str,
    topic: str,
    request: Request,
    authorization: str | None = Header(None),
    limit: int = Query(10, ge=1, le=100),
):
    await require_bss_bearer(request, slug, authorization)
    meta = bss_subsystem(slug)
    if not meta:
        raise HTTPException(status_code=404, detail="unknown slug")
    svc = _bss_svc(request)
    bundle = await svc.get_backbone_artifacts()
    streams = bundle.get("streams") or {}
    events = streams.get(topic)
    if events is None:
        raise HTTPException(status_code=404, detail="topic not found")
    return JSONResponse({"topic": topic, "events": list(events)[:limit]})


@router.get("/{slug}/services/data/v59.0/sobjects/Account/{record_id}")
async def sf_account_shim(
    slug: str,
    record_id: str,
    request: Request,
    authorization: str | None = Header(None),
):
    """Salesforce REST shim for CRM simulator — returns vendor JSON, not TMF."""
    await require_bss_bearer(request, slug, authorization)
    if slug != "crm_customer_master":
        raise HTTPException(status_code=404, detail="sObject shim only on CRM simulator")
    return {
        "Id": record_id,
        "Name": "Faisal Al-Harbi",
        "Type": "Customer",
        "Segment__c": "consumer",
        "KYC_Status__c": "VERIFIED",
        "Tenure_Months__c": 14,
        "ParentId": None,
        "attributes": {"type": "Account", "url": f"/services/data/v59.0/sobjects/Account/{record_id}"},
    }