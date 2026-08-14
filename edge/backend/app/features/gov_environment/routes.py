"""GRSIP environment routes — weather conditions and environmental risk."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends
from pydantic import BaseModel, ConfigDict

from app.db.database import SessionLocal
from app.db.gov_models import GovWeatherRecord
from app.features.gov_auth.service import get_current_user
from app.features.gov_environment.service import fetch_current_weather, latest_weather

router = APIRouter(prefix="/gov/environment", tags=["gov-environment"], dependencies=[Depends(get_current_user)])


class WeatherOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    recorded_at: datetime
    temperature_c: float
    humidity_pct: float
    precipitation_mm: float
    wind_kph: float
    visibility_km: float
    condition: str
    weather_risk: str
    source: str


class EnvironmentSummary(BaseModel):
    current: WeatherOut | None
    visibility_index: float  # 0-100, higher is better
    road_weather_score: float  # 0-100, higher is safer
    flood_alert: bool
    advisory: str


@router.get("/current", response_model=WeatherOut | None)
async def current_weather(refresh: bool = False) -> WeatherOut | None:
    """Latest Chennai weather; `refresh=true` forces an Open-Meteo fetch."""
    record = None
    if refresh:
        record = await fetch_current_weather()
    if record is None:
        record = latest_weather()
    if record is None:
        # First run offline: fetch once; if that also fails, report nothing yet.
        record = await fetch_current_weather()
    return WeatherOut.model_validate(record) if record else None


@router.get("/summary", response_model=EnvironmentSummary)
async def environment_summary() -> EnvironmentSummary:
    record = latest_weather()
    if record is None:
        record = await fetch_current_weather()
    if record is None:
        return EnvironmentSummary(
            current=None,
            visibility_index=0,
            road_weather_score=0,
            flood_alert=False,
            advisory="Weather service unreachable and no cached observation available yet.",
        )

    visibility_index = round(min(100.0, record.visibility_km / 10 * 100), 1)
    penalty = {"low": 0, "medium": 22, "high": 45, "critical": 70}[record.weather_risk]
    road_weather_score = round(max(5.0, visibility_index * 0.4 + (100 - penalty) * 0.6), 1)
    flood_alert = record.precipitation_mm > 12 or record.condition in ("heavy_rain", "storm")

    advisories = {
        "low": "Conditions normal. No weather-related restrictions in effect.",
        "medium": "Exercise caution: reduced visibility or wet roads on parts of the network.",
        "high": "Weather advisory active: advise reduced speeds and heightened patrol readiness.",
        "critical": "Severe weather: activate emergency protocols and consider closures on exposed corridors.",
    }
    return EnvironmentSummary(
        current=WeatherOut.model_validate(record),
        visibility_index=visibility_index,
        road_weather_score=road_weather_score,
        flood_alert=flood_alert,
        advisory=advisories[record.weather_risk],
    )


@router.get("/history", response_model=list[WeatherOut])
def weather_history(hours: int = 48) -> list[WeatherOut]:
    since = datetime.now(timezone.utc) - timedelta(hours=min(hours, 24 * 14))
    with SessionLocal() as session:
        rows = (
            session.query(GovWeatherRecord)
            .filter(GovWeatherRecord.recorded_at >= since)
            .order_by(GovWeatherRecord.recorded_at)
            .all()
        )
        return [WeatherOut.model_validate(r) for r in rows]
