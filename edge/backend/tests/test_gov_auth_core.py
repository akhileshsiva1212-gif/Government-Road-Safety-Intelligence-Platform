"""Tests for the GRSIP auth + core registry modules.

These run against the same app instance (and dev SQLite) as the rest of the
suite; the Chennai dataset is seeded on first startup and is deterministic.
"""

from __future__ import annotations

from fastapi.testclient import TestClient


def _client() -> TestClient:
    from app.main import app

    return TestClient(app)


def _login(client: TestClient, username: str = "admin", password: str = "grsip@2026") -> dict:
    res = client.post("/api/v1/gov/auth/login", json={"username": username, "password": password})
    assert res.status_code == 200, res.text
    return res.json()


def test_login_rejects_bad_credentials():
    with _client() as client:
        res = client.post("/api/v1/gov/auth/login", json={"username": "admin", "password": "wrong"})
        assert res.status_code == 401


def test_login_issues_token_and_profile():
    with _client() as client:
        body = _login(client)
        assert body["token"]
        assert body["user"]["role"] == "admin"
        assert body["user"]["role_label"] == "System Administrator"
        assert body["user"]["department"]


def test_me_requires_auth():
    with _client() as client:
        assert client.get("/api/v1/gov/auth/me").status_code == 401


def test_me_returns_profile_with_token():
    with _client() as client:
        token = _login(client, "officer")["token"]
        res = client.get("/api/v1/gov/auth/me", headers={"Authorization": f"Bearer {token}"})
        assert res.status_code == 200
        assert res.json()["username"] == "officer"


def test_core_endpoints_require_auth():
    with _client() as client:
        assert client.get("/api/v1/gov/roads").status_code == 401


def test_core_registry_seeded_and_readable():
    with _client() as client:
        token = _login(client)["token"]
        headers = {"Authorization": f"Bearer {token}"}

        roads = client.get("/api/v1/gov/roads", headers=headers).json()
        assert len(roads) >= 40
        anna_salai = next(r for r in roads if "Anna Salai" in r["name"])
        assert anna_salai["polyline"]  # geometry present for the map
        assert anna_salai["risk_level"] in ("low", "medium", "high", "critical")

        districts = client.get("/api/v1/gov/districts", headers=headers).json()
        assert len(districts) == 15

        cameras = client.get("/api/v1/gov/cameras", headers=headers).json()
        assert len(cameras) >= 60

        departments = client.get("/api/v1/gov/departments", headers=headers).json()
        assert len(departments) == 6

        hospitals = client.get("/api/v1/gov/facilities?facility_type=hospital", headers=headers).json()
        assert len(hospitals) >= 10


def test_existing_nexasecure_endpoints_stay_open():
    """GRSIP auth must not lock down the original edge-product API."""
    with _client() as client:
        assert client.get("/api/v1/health").status_code == 200
        assert client.get("/api/v1/events").status_code == 200
