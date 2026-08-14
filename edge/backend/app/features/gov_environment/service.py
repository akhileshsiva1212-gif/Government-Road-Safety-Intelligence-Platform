"""GRSIP environment service — fetches Chennai weather from Open-Meteo.

Open-Meteo is free and key-less, which keeps the demo runnable anywhere. Every
successful fetch is persisted as a GovWeatherRecord; when offline, the API
serves the last stored record so dashboards never go blank.
"""

from __future__ import annotations

import asyncio
from datetime import datetime, timezone

import httpx

from app.core.logging import get_logger
from app.db.database import SessionLocal
from app.db.gov_models import GovWeatherRecord

logger = get_logger("gov.environment")

CHENNAI_LAT = 13.0827
CHENNAI_LNG = 80.2707

OPEN_METEO_URL = (
    "https://api.open-meteo.com/v1/forecast"
    f"?latitude={CHENNAI_LAT}&longitude={CHENNAI_LNG}"
    "&current=temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m,visibility,weather_code"
    "&timezone=Asia%2FKolkata"
)

# WMO weather codes → platform condition buckets.
_CODE_CONDITION: list[tuple[set[int], str]] = [
    ({0}, "clear"),
    ({1, 2, 3}, "cloudy"),
    ({45, 48}, "fog"),
    ({51, 53, 55, 56, 57, 61, 63, 80, 81}, "rain"),
    ({65, 66, 67, 82}, "heavy_rain"),
    ({95, 96, 99}, "storm"),
]


def _condition_for(code: int) -> str:
    for codes, condition in _CODE_CONDITION:
        if code in codes:
            return condition
    return "cloudy"


def _risk_for(condition: str, visibility_km: float, precipitation_mm: float) -> str:
    if condition in ("storm", "heavy_rain") or visibility_km < 1 or precipitation_mm > 15:
        return "critical" if condition == "storm" or visibility_km < 0.5 else "high"
    if condition in ("rain", "fog") or visibility_km < 4:
        return "medium"
    return "low"


async def fetch_current_weather() -> GovWeatherRecord | None:
    """Fetch and persist the current Chennai weather; None when unreachable."""
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            res = await client.get(OPEN_METEO_URL)
            res.raise_for_status()
            current = res.json()["current"]
    except Exception:  # noqa: BLE001 — network failures degrade to cached data
        logger.warning("Open-Meteo unreachable; serving last stored weather record")
        return None

    visibility_km = round(float(current.get("visibility", 10_000)) / 1000, 1)
    condition = _condition_for(int(current.get("weather_code", 1)))
    precipitation = float(current.get("precipitation", 0.0))
    record = GovWeatherRecord(
        recorded_at=datetime.now(timezone.utc),
        temperature_c=float(current.get("temperature_2m", 30.0)),
        humidity_pct=float(current.get("relative_humidity_2m", 70.0)),
        precipitation_mm=precipitation,
        wind_kph=float(current.get("wind_speed_10m", 0.0)),
        visibility_km=visibility_km,
        condition=condition,
        weather_risk=_risk_for(condition, visibility_km, precipitation),
        source="open_meteo",
    )
    with SessionLocal() as session:
        session.add(record)
        session.commit()
        session.refresh(record)
    return record


def latest_weather() -> GovWeatherRecord | None:
    with SessionLocal() as session:
        return (
            session.query(GovWeatherRecord)
            .order_by(GovWeatherRecord.recorded_at.desc())
            .first()
        )


class WeatherService:
    """Background task: refresh Chennai weather every 30 minutes."""

    def __init__(self, interval_seconds: float = 1800.0) -> None:
        self._interval = interval_seconds
        self._task: asyncio.Task | None = None

    def start(self) -> None:
        if self._task is None:
            self._task = asyncio.create_task(self._run(), name="gov-weather")

    async def stop(self) -> None:
        if self._task is not None:
            self._task.cancel()
            try:
                await self._task
            except asyncio.CancelledError:
                pass
            self._task = None

    async def _run(self) -> None:
        logger.info("gov weather service started (Open-Meteo, Chennai)")
        while True:
            try:
                await fetch_current_weather()
            except Exception:  # noqa: BLE001
                logger.exception("weather refresh failed")
            await asyncio.sleep(self._interval)


weather_service = WeatherService()
