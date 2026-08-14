"""GRSIP core registry routes — reference data every module consumes."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.db.database import SessionLocal
from app.db.gov_models import (
    GovCamera,
    GovComplaint,
    GovDepartment,
    GovDistrict,
    GovEmergencyEvent,
    GovFacility,
    GovIncident,
    GovRecommendation,
    GovRoad,
    GovRoadIssue,
    GovTrafficSnapshot,
    GovWeatherRecord,
)
from app.features.gov_auth.service import get_current_user
from app.features.gov_core.schemas import (
    CameraOut,
    DepartmentOut,
    DistrictOut,
    FacilityOut,
    RoadOut,
)

router = APIRouter(prefix="/gov", tags=["gov-core"], dependencies=[Depends(get_current_user)])


@router.get("/districts", response_model=list[DistrictOut])
def list_districts() -> list[DistrictOut]:
    with SessionLocal() as session:
        rows = session.query(GovDistrict).order_by(GovDistrict.name).all()
        return [DistrictOut.model_validate(r) for r in rows]


@router.get("/roads", response_model=list[RoadOut])
def list_roads(district_id: str | None = None, risk_level: str | None = None) -> list[RoadOut]:
    with SessionLocal() as session:
        q = session.query(GovRoad)
        if district_id:
            q = q.filter(GovRoad.district_id == district_id)
        if risk_level:
            q = q.filter(GovRoad.risk_level == risk_level)
        rows = q.order_by(GovRoad.safety_score).all()
        return [RoadOut.model_validate(r) for r in rows]


@router.get("/roads/{road_id}", response_model=RoadOut)
def get_road(road_id: str) -> RoadOut:
    with SessionLocal() as session:
        road = session.get(GovRoad, road_id)
        if road is None:
            raise HTTPException(status_code=404, detail="Road not found.")
        return RoadOut.model_validate(road)


@router.get("/cameras", response_model=list[CameraOut])
def list_cameras(district_id: str | None = None, source_type: str | None = None) -> list[CameraOut]:
    with SessionLocal() as session:
        q = session.query(GovCamera)
        if district_id:
            q = q.filter(GovCamera.district_id == district_id)
        if source_type:
            q = q.filter(GovCamera.source_type == source_type)
        rows = q.order_by(GovCamera.code).all()
        return [CameraOut.model_validate(r) for r in rows]


@router.get("/departments", response_model=list[DepartmentOut])
def list_departments() -> list[DepartmentOut]:
    with SessionLocal() as session:
        rows = session.query(GovDepartment).order_by(GovDepartment.name).all()
        return [DepartmentOut.model_validate(r) for r in rows]


@router.get("/facilities", response_model=list[FacilityOut])
def list_facilities(facility_type: str | None = None) -> list[FacilityOut]:
    with SessionLocal() as session:
        q = session.query(GovFacility)
        if facility_type:
            q = q.filter(GovFacility.facility_type == facility_type)
        rows = q.order_by(GovFacility.name).all()
        return [FacilityOut.model_validate(r) for r in rows]


# ---------------------------------------------------------------- home portal

class HomeStats(BaseModel):
    total_roads: int
    live_cameras: int
    active_alerts: int
    emergency_cases: int
    road_health_score: float
    traffic_density: float
    resolved_today: int
    pending_complaints: int


class HomeAlert(BaseModel):
    kind: str  # ai_alert/high_risk_road/accident/weather
    title: str
    detail: str
    severity: str
    link: str


class HomeActivity(BaseModel):
    at: datetime
    label: str
    detail: str
    category: str


class HomePortalData(BaseModel):
    stats: HomeStats
    critical_alerts: list[HomeAlert]
    recent_activities: list[HomeActivity]
    high_risk_roads: list[dict]


@router.get("/home", response_model=HomePortalData)
def home_portal() -> HomePortalData:
    """Single aggregate payload for the one-screen Home Portal."""
    now = datetime.now(timezone.utc)
    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    with SessionLocal() as session:
        roads = session.query(GovRoad).all()
        avg_health = round(sum(r.health_score for r in roads) / len(roads), 1) if roads else 0.0

        recent_traffic = (
            session.query(GovTrafficSnapshot)
            .filter(GovTrafficSnapshot.recorded_at >= now - timedelta(hours=3))
            .all()
        )
        avg_density = (
            round(sum(s.density_pct for s in recent_traffic) / len(recent_traffic), 1) if recent_traffic else 0.0
        )

        resolved_today = (
            session.query(GovIncident).filter(GovIncident.resolved_at.isnot(None), GovIncident.resolved_at >= today_start).count()
            + session.query(GovComplaint).filter(GovComplaint.resolved_at.isnot(None), GovComplaint.resolved_at >= today_start).count()
        )

        stats = HomeStats(
            total_roads=len(roads),
            live_cameras=session.query(GovCamera).filter(GovCamera.status == "online").count(),
            active_alerts=session.query(GovRoadIssue).filter(GovRoadIssue.status.in_(["open", "verified", "in_repair"])).count(),
            emergency_cases=session.query(GovEmergencyEvent).filter(
                GovEmergencyEvent.status.in_(["detected", "dispatched", "responding"])
            ).count(),
            road_health_score=avg_health,
            traffic_density=avg_density,
            resolved_today=resolved_today,
            pending_complaints=session.query(GovComplaint).filter(
                GovComplaint.status.in_(["open", "assigned", "in_progress"])
            ).count(),
        )

        # Critical alerts: newest critical/high issues, incidents, weather.
        alerts: list[HomeAlert] = []
        for i in (
            session.query(GovIncident)
            .filter(GovIncident.status.in_(["open", "verifying", "responding"]), GovIncident.severity.in_(["high", "critical"]))
            .order_by(GovIncident.occurred_at.desc())
            .limit(3)
            .all()
        ):
            alerts.append(HomeAlert(kind="accident" if i.incident_type == "accident" else "ai_alert",
                                    title=i.title, detail=f"{i.ref_no} · {i.status}", severity=i.severity,
                                    link="/respond/incidents"))
        for r in sorted(roads, key=lambda r: r.safety_score)[:2]:
            if r.risk_level in ("high", "critical"):
                alerts.append(HomeAlert(kind="high_risk_road", title=f"High-risk corridor: {r.name}",
                                        detail=f"Safety score {r.safety_score}/100 · {r.accident_count_year} accidents in 12m",
                                        severity=r.risk_level, link="/analyze/risk"))
        weather = session.query(GovWeatherRecord).order_by(GovWeatherRecord.recorded_at.desc()).first()
        if weather and weather.weather_risk in ("medium", "high", "critical"):
            alerts.append(HomeAlert(kind="weather", title=f"Weather advisory: {weather.condition.replace('_', ' ')}",
                                    detail=f"Visibility {weather.visibility_km} km · risk {weather.weather_risk}",
                                    severity="high" if weather.weather_risk in ("high", "critical") else "medium",
                                    link="/monitor/environment"))

        # Recent activity feed across the platform.
        activities: list[HomeActivity] = []
        for i in session.query(GovIncident).order_by(GovIncident.occurred_at.desc()).limit(4).all():
            activities.append(HomeActivity(at=i.occurred_at, label=i.title, detail=i.ref_no, category="incident"))
        for c in session.query(GovComplaint).order_by(GovComplaint.created_at.desc()).limit(3).all():
            activities.append(HomeActivity(at=c.created_at, label=c.title, detail=c.ref_no, category="complaint"))
        for rec in session.query(GovRecommendation).order_by(GovRecommendation.created_at.desc()).limit(2).all():
            activities.append(HomeActivity(at=rec.created_at, label=rec.title, detail=f"AI recommendation · {rec.priority}", category="recommendation"))
        activities.sort(key=lambda a: a.at, reverse=True)

        high_risk = [
            {"name": r.name, "safety_score": r.safety_score, "risk_level": r.risk_level}
            for r in sorted(roads, key=lambda r: r.safety_score)[:5]
        ]

        return HomePortalData(
            stats=stats,
            critical_alerts=alerts[:6],
            recent_activities=activities[:8],
            high_risk_roads=high_risk,
        )
