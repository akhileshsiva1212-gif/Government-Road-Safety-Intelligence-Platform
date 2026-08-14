"""SOS / Emergency REST routes."""

from __future__ import annotations

from fastapi import APIRouter
from pydantic import BaseModel

from app.features.sos.service import service

router = APIRouter(prefix="/sos", tags=["sos"])


class ArmRequest(BaseModel):
    reason: str = "Manual SOS"
    lat: float | None = None   # GPS latitude from browser Geolocation API
    lng: float | None = None   # GPS longitude from browser Geolocation API


@router.get("/status")
async def status() -> dict:
    """Return the current SOS state, countdown, and last-known GPS coordinates."""
    return service.status()


@router.post("/arm")
async def arm(req: ArmRequest) -> dict:
    """Manually arm the SOS countdown (driver-initiated emergency).

    `lat` and `lng` are optional — sent by the browser when Geolocation permission
    has been granted. They are stored and included in the dispatch advisory.
    """
    return service.arm(reason=req.reason, auto=False, lat=req.lat, lng=req.lng)


@router.post("/cancel")
async def cancel() -> dict:
    """Cancel an armed SOS countdown."""
    return service.cancel()


@router.post("/reset")
async def reset() -> dict:
    """Clear a dispatched SOS back to idle once the incident is handled."""
    return service.reset()
