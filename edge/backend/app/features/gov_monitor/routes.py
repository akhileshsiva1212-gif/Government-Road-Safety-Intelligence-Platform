"""GRSIP monitor routes — stats, road issues, traffic, frame analysis, monitor analytics."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import func

from app.db.database import SessionLocal
from app.db.gov_models import (
    GovCamera,
    GovIncident,
    GovRoad,
    GovRoadIssue,
    GovTrafficSnapshot,
    GovWeatherRecord,
)
from app.features.gov_auth.service import get_current_user
from app.features.gov_monitor.schemas import (
    AnalyzeFrameRequest,
    AnalyzeFrameResponse,
    MonitorStats,
    RoadIssueOut,
    TrafficSnapshotOut,
)
from app.features.gov_monitor.service import analyze_frame

router = APIRouter(prefix="/gov/monitor", tags=["gov-monitor"], dependencies=[Depends(get_current_user)])


def _now() -> datetime:
    return datetime.now(timezone.utc)


@router.get("/stats", response_model=MonitorStats)
def monitor_stats() -> MonitorStats:
    with SessionLocal() as session:
        roads = session.query(GovRoad).count()
        cams_total = session.query(GovCamera).count()
        cams_online = session.query(GovCamera).filter(GovCamera.status == "online").count()
        open_issues = session.query(GovRoadIssue).filter(GovRoadIssue.status.in_(["open", "verified", "in_repair"])).count()
        high_risk = session.query(GovRoad).filter(GovRoad.risk_level.in_(["high", "critical"])).count()
        live_incidents = session.query(GovIncident).filter(GovIncident.status.in_(["open", "verifying", "responding"])).count()

        hour_ago = _now() - timedelta(hours=2)
        avg_density = (
            session.query(func.avg(GovTrafficSnapshot.density_pct))
            .filter(GovTrafficSnapshot.recorded_at >= hour_ago)
            .scalar()
        )
        if avg_density is None:  # fall back to latest known snapshots
            avg_density = session.query(func.avg(GovTrafficSnapshot.density_pct)).scalar() or 0

        weather_alerts = (
            session.query(GovWeatherRecord)
            .filter(GovWeatherRecord.recorded_at >= _now() - timedelta(hours=24),
                    GovWeatherRecord.weather_risk.in_(["high", "critical"]))
            .count()
        )

        return MonitorStats(
            roads_monitored=roads,
            cameras_connected=cams_online,
            cameras_total=cams_total,
            active_alerts=open_issues,
            high_risk_roads=high_risk,
            avg_traffic_density=round(float(avg_density), 1),
            weather_alerts=weather_alerts,
            live_incidents=live_incidents,
        )


@router.get("/road-issues", response_model=list[RoadIssueOut])
def list_road_issues(
    category: str | None = None,
    severity: str | None = None,
    status: str | None = None,
    road_id: str | None = None,
    limit: int = 300,
) -> list[RoadIssueOut]:
    with SessionLocal() as session:
        q = session.query(GovRoadIssue).order_by(GovRoadIssue.detected_at.desc())
        if category:
            q = q.filter(GovRoadIssue.category == category)
        if severity:
            q = q.filter(GovRoadIssue.severity == severity)
        if status:
            q = q.filter(GovRoadIssue.status == status)
        if road_id:
            q = q.filter(GovRoadIssue.road_id == road_id)
        return [RoadIssueOut.model_validate(i) for i in q.limit(min(limit, 500)).all()]


@router.post("/road-issues/{issue_id}/verify", response_model=RoadIssueOut)
def verify_issue(issue_id: str) -> RoadIssueOut:
    with SessionLocal() as session:
        issue = session.get(GovRoadIssue, issue_id)
        if issue is None:
            raise HTTPException(status_code=404, detail="Issue not found.")
        if issue.status == "open":
            issue.status = "verified"
        session.commit()
        session.refresh(issue)
        return RoadIssueOut.model_validate(issue)


@router.get("/traffic/latest", response_model=list[TrafficSnapshotOut])
def latest_traffic() -> list[TrafficSnapshotOut]:
    """Most recent snapshot per road (for the live traffic table/map)."""
    with SessionLocal() as session:
        sub = (
            session.query(GovTrafficSnapshot.road_id, func.max(GovTrafficSnapshot.recorded_at).label("latest"))
            .group_by(GovTrafficSnapshot.road_id)
            .subquery()
        )
        rows = (
            session.query(GovTrafficSnapshot)
            .join(sub, (GovTrafficSnapshot.road_id == sub.c.road_id) & (GovTrafficSnapshot.recorded_at == sub.c.latest))
            .all()
        )
        return [TrafficSnapshotOut.model_validate(r) for r in rows]


class TrafficTrendPoint(BaseModel):
    date: str
    avg_density: float
    avg_speed: float
    total_violations: int


@router.get("/traffic/trend", response_model=list[TrafficTrendPoint])
def traffic_trend(days: int = 30, road_id: str | None = None) -> list[TrafficTrendPoint]:
    since = _now() - timedelta(days=min(days, 90))
    with SessionLocal() as session:
        q = session.query(GovTrafficSnapshot).filter(GovTrafficSnapshot.recorded_at >= since)
        if road_id:
            q = q.filter(GovTrafficSnapshot.road_id == road_id)
        by_day: dict[str, list] = {}
        for s in q.all():
            by_day.setdefault(s.recorded_at.date().isoformat(), []).append(s)
        out = []
        for day in sorted(by_day):
            snaps = by_day[day]
            out.append(
                TrafficTrendPoint(
                    date=day,
                    avg_density=round(sum(s.density_pct for s in snaps) / len(snaps), 1),
                    avg_speed=round(sum(s.avg_speed_kph for s in snaps) / len(snaps), 1),
                    total_violations=sum(s.violations for s in snaps),
                )
            )
        return out


@router.post("/analyze-frame", response_model=AnalyzeFrameResponse)
def analyze_monitoring_frame(body: AnalyzeFrameRequest) -> AnalyzeFrameResponse:
    """Prototype analysis pipeline for uploaded/live monitoring frames."""
    return analyze_frame(body)


class MonitorAnalytics(BaseModel):
    road_health_trend: list[dict]
    issues_by_type: list[dict]
    issues_by_severity: list[dict]
    issues_by_district: list[dict]
    incident_frequency: list[dict]


@router.get("/analytics", response_model=MonitorAnalytics)
def monitor_analytics(days: int = 30) -> MonitorAnalytics:
    since = _now() - timedelta(days=min(days, 90))
    with SessionLocal() as session:
        # Health trend approximated from issue creation vs resolution over time.
        roads = session.query(GovRoad).all()
        avg_health_now = sum(r.health_score for r in roads) / max(1, len(roads))
        issues = session.query(GovRoadIssue).filter(GovRoadIssue.detected_at >= since).all()
        by_day_new: dict[str, int] = {}
        for i in issues:
            by_day_new[i.detected_at.date().isoformat()] = by_day_new.get(i.detected_at.date().isoformat(), 0) + 1
        trend = []
        rolling = avg_health_now + len(issues) * 0.04  # walk back from today
        for offset in range(min(days, 90), -1, -1):
            day = (_now() - timedelta(days=offset)).date().isoformat()
            rolling -= by_day_new.get(day, 0) * 0.08
            rolling += 0.05  # steady repair recovery
            trend.append({"date": day, "avg_health": round(max(30, min(96, rolling)), 1)})

        issues_by_type = [
            {"type": t, "count": n}
            for t, n in session.query(GovRoadIssue.issue_type, func.count())
            .group_by(GovRoadIssue.issue_type)
            .order_by(func.count().desc())
            .all()
        ]
        issues_by_severity = [
            {"severity": s, "count": n}
            for s, n in session.query(GovRoadIssue.severity, func.count()).group_by(GovRoadIssue.severity).all()
        ]
        from app.db.gov_models import GovDistrict

        district_names = {d.id: d.name for d in session.query(GovDistrict).all()}
        issues_by_district = [
            {"district": district_names.get(d, d), "count": n}
            for d, n in session.query(GovRoadIssue.district_id, func.count())
            .filter(GovRoadIssue.status.in_(["open", "verified", "in_repair"]))
            .group_by(GovRoadIssue.district_id)
            .order_by(func.count().desc())
            .limit(10)
            .all()
        ]

        incidents = session.query(GovIncident).filter(GovIncident.occurred_at >= since).all()
        by_day_inc: dict[str, int] = {}
        for i in incidents:
            by_day_inc[i.occurred_at.date().isoformat()] = by_day_inc.get(i.occurred_at.date().isoformat(), 0) + 1
        incident_frequency = [{"date": d, "count": by_day_inc[d]} for d in sorted(by_day_inc)]

        return MonitorAnalytics(
            road_health_trend=trend,
            issues_by_type=issues_by_type,
            issues_by_severity=issues_by_severity,
            issues_by_district=issues_by_district,
            incident_frequency=incident_frequency,
        )
