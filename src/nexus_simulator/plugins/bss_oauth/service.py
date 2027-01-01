"""In-memory OAuth for BSS product simulators (Salesforce-shaped + neutral)."""

from __future__ import annotations

import os
import secrets
import time
from typing import Any
from urllib.parse import urlencode

SIM_AUTH_CODE = "sim-auth-code"
SIM_ACCESS_TOKEN = "sim-access-token"
SIM_REFRESH_TOKEN = "sim-refresh-token"

_DEFAULT_SECRET = "sim-secret"


def _public_bss_base(slug: str) -> str:
    origin = (
        os.getenv("NEXUS_SIMULATOR_PUBLIC_ORIGIN")
        or os.getenv("SIMULATOR_PUBLIC_ORIGIN")
        or "http://localhost:8080"
    ).rstrip("/")
    return f"{origin}/api/v1/bss-simulator/subsystems/{slug}"


class BssOAuthService:
    """Per-slug token vault and OAuth helpers."""

    def __init__(self, slug: str, *, scopes: list[str] | None = None, vendor_family: str = "salesforce") -> None:
        self.slug = slug
        self.scopes = scopes or ["api"]
        self.vendor_family = vendor_family
        self._oauth_states: dict[str, dict[str, str]] = {}
        self._tokens: dict[str, Any] = {
            "access_token": "",
            "refresh_token": "",
            "expires_at": 0,
            "instance_url": _public_bss_base(slug),
            "token_type": "Bearer",
        }
        self._client: dict[str, str] = {
            "client_id": f"bss-sim-{slug}",
            "client_secret": _DEFAULT_SECRET,
            "redirect_uri": "http://localhost/callback",
        }
        self._connected = False

    @property
    def connected(self) -> bool:
        if not self._connected:
            return False
        exp = int(self._tokens.get("expires_at") or 0)
        if exp and exp < int(time.time()):
            return bool(self._tokens.get("access_token"))
        return True

    def init_oauth_flow(self, client_id: str, redirect_uri: str, scope: str | None = None) -> dict[str, str]:
        state = secrets.token_urlsafe(16)
        self._oauth_states[state] = {
            "client_id": client_id,
            "redirect_uri": redirect_uri,
        }
        params = {
            "client_id": client_id,
            "response_type": "code",
            "redirect_uri": redirect_uri,
            "state": state,
            "scope": scope or " ".join(self.scopes),
        }
        auth_url = f"{_public_bss_base(self.slug)}/oauth/authorize?{urlencode(params)}"
        return {"auth_url": auth_url, "state": state}

    def authorize_redirect(self, client_id: str, redirect_uri: str, state: str, scope: str | None = None) -> str:
        self._oauth_states[state] = {"client_id": client_id, "redirect_uri": redirect_uri}
        code = SIM_AUTH_CODE
        q = urlencode({"code": code, "state": state})
        sep = "&" if "?" in redirect_uri else "?"
        return f"{redirect_uri}{sep}{q}"

    def exchange_code(
        self,
        code: str,
        client_id: str,
        client_secret: str,
        redirect_uri: str,
    ) -> dict[str, Any]:
        if code != SIM_AUTH_CODE and not code.startswith("sim-"):
            raise ValueError("Invalid authorization code")
        if client_secret and client_secret != _DEFAULT_SECRET:
            pass  # accept any non-empty in practice mode
        return self._issue_tokens(client_id, redirect_uri)

    def save_direct_tokens(
        self,
        client_id: str,
        client_secret: str,
        access_token: str,
        refresh_token: str,
        redirect_uri: str | None = None,
    ) -> dict[str, Any]:
        now = int(time.time())
        self._client.update(
            {
                "client_id": client_id,
                "client_secret": client_secret or _DEFAULT_SECRET,
                "redirect_uri": redirect_uri or self._client["redirect_uri"],
            }
        )
        at = access_token or SIM_ACCESS_TOKEN
        rt = refresh_token or SIM_REFRESH_TOKEN
        self._tokens = {
            "access_token": at,
            "refresh_token": rt,
            "expires_at": now + 7200,
            "instance_url": _public_bss_base(self.slug),
            "token_type": "Bearer",
        }
        self._connected = True
        return self.token_response()

    def token_from_grant(
        self,
        grant_type: str,
        code: str | None = None,
        refresh_token: str | None = None,
        client_id: str | None = None,
        client_secret: str | None = None,
        redirect_uri: str | None = None,
    ) -> dict[str, Any]:
        if grant_type == "authorization_code":
            return self.exchange_code(
                code or "",
                client_id or self._client["client_id"],
                client_secret or self._client["client_secret"],
                redirect_uri or self._client["redirect_uri"],
            )
        if grant_type == "refresh_token":
            if refresh_token and refresh_token != self._tokens.get("refresh_token"):
                if refresh_token != SIM_REFRESH_TOKEN:
                    raise ValueError("Invalid refresh token")
            return self._issue_tokens(
                client_id or self._client["client_id"],
                redirect_uri or self._client["redirect_uri"],
            )
        raise ValueError(f"Unsupported grant_type: {grant_type}")

    def _issue_tokens(self, client_id: str, redirect_uri: str) -> dict[str, Any]:
        now = int(time.time())
        self._client["client_id"] = client_id
        self._client["redirect_uri"] = redirect_uri
        self._tokens = {
            "access_token": f"{SIM_ACCESS_TOKEN}-{secrets.token_hex(4)}",
            "refresh_token": f"{SIM_REFRESH_TOKEN}-{secrets.token_hex(4)}",
            "expires_at": now + 3600,
            "instance_url": _public_bss_base(self.slug),
            "token_type": "Bearer",
        }
        self._connected = True
        return self.token_response()

    def token_response(self) -> dict[str, Any]:
        exp = int(self._tokens.get("expires_at") or 0)
        now = int(time.time())
        out: dict[str, Any] = {
            "access_token": self._tokens["access_token"],
            "refresh_token": self._tokens.get("refresh_token"),
            "token_type": "Bearer",
            "expires_in": max(0, exp - now) if exp else 3600,
            "instance_url": self._tokens.get("instance_url"),
            "scope": " ".join(self.scopes),
            "vendor": self.vendor_family,
            "slug": self.slug,
        }
        return out

    def revoke(self) -> None:
        self._connected = False
        self._tokens = {
            "access_token": "",
            "refresh_token": "",
            "expires_at": 0,
            "instance_url": _public_bss_base(self.slug),
            "token_type": "Bearer",
        }

    def validate_bearer(self, token: str | None) -> bool:
        if not token:
            return False
        if token == SIM_ACCESS_TOKEN:
            return True
        if token == self._tokens.get("access_token") and self._connected:
            return True
        return False