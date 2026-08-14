"""GRSIP analyze routes — the intelligence engine.

Risk scores, black-spot intelligence, trend analysis and AI recommendations,
all computed from the live platform data spine (roads, issues, incidents,
traffic, complaints).
"""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict
from sqlalchemy import func

from app.db.database import SessionLocal
from app.db.gov_models import (
    GovComplaint,
    GovDistrict,
    GovIncident,
    GovRecommendation,
    GovRiskScore,
    GovRoad,
    GovRoadIssue,
    GovTrafficSnapshot,
    GovWeatherRecord,
)
from app.features.gov_auth.service import get_current_user

router = APIRouter(prefix="/gov/analyze", tags=["gov-analyze"], dependencies=[Depends(get_current_user)])


def _now() -> datetime:
    return datetime.now(timezone.utc)


class RiskScoreOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    entity_type: str
    entity_id: str
    score: float
    level: str
    reason: str
    confidence: float
    recommendation: str
    computed_at: datetime


class RiskEntry(BaseModel):
    entity_type: str
    entity_id: str
    entity_name: str
    score: float
    level: str
    reason: str
    confidence: float
    recommendation: str


class RiskAssessment(BaseModel):
    city: RiskEntry
    districts: list[RiskEntry]
    roads: list[RiskEntry]


@router.get("/risk", response_model=RiskAssessment)
def risk_assessment() -> RiskAssessment:
    with SessionLocal() as session:
        roads = {r.id: r for r in session.query(GovRoad).all()}
        districts = {d.id: d for d in session.query(GovDistrict).all()}
        scores = session.query(GovRiskScore).order_by(GovRiskScore.computed_at.desc()).all()

        # Latest score per entity.
        latest: dict[tuple[str, str], GovRiskScore] = {}
        for s in scores:
            key = (s.entity_type, s.entity_id)
            if key not in latest:
                latest[key] = s

        def entry(s: GovRiskScore) -> RiskEntry:
            if s.entity_type == "road":
                name = roads.get(s.entity_id).name if s.entity_id in roads else s.entity_id
            elif s.entity_type == "district":
                name = districts.get(s.entity_id).name if s.entity_id in districts else s.entity_id
            else:
                name = "Greater Chennai"
            return RiskEntry(
                entity_type=s.entity_type,
                entity_id=s.entity_id,
                entity_name=name,
                score=s.score,
                level=s.level,
                reason=s.reason,
                confidence=s.confidence,
                recommendation=s.recommendation,
            )

        city = next((entry(s) for (t, _), s in latest.items() if t == "city"), None)
        district_entries = sorted(
            (entry(s) for (t, _), s in latest.items() if t == "district"), key=lambda e: -e.score
        )
        road_entries = sorted((entry(s) for (t, _), s in latest.items() if t == "road"), key=lambda e: -e.score)

        if city is None:
            raise HTTPException(status_code=503, detail="Risk scores not computed yet.")
        return RiskAssessment(city=city, districts=district_entries, roads=road_entries)


class BlackSpot(BaseModel):
    road_id: str
    road_name: str
    district: str
    lat: float
    lng: float
    accident_count: int
    open_issues: int
    avg_density: float
    risk_score: float
    rank: int
    factors: list[str]


@router.get("/black-spots", response_model=list[BlackSpot])
def black_spots(limit: int = 12) -> list[BlackSpot]:
    """Accident-prone locations ranked by combined risk factors."""
    with SessionLocal() as session:
        roads = session.query(GovRoad).all()
        districts = {d.id: d.name for d in session.query(GovDistrict).all()}

        issue_counts = dict(
            session.query(GovRoadIssue.road_id, func.count())
            .filter(GovRoadIssue.status.in_(["open", "verified", "in_repair"]))
            .group_by(GovRoadIssue.road_id)
            .all()
        )
        since = _now() - timedelta(days=7)
        density_rows = (
            session.query(GovTrafficSnapshot.road_id, func.avg(GovTrafficSnapshot.density_pct))
            .filter(GovTrafficSnapshot.recorded_at >= since)
            .group_by(GovTrafficSnapshot.road_id)
            .all()
        )
        densities = {r: float(v or 0) for r, v in density_rows}

        spots: list[BlackSpot] = []
        for road in roads:
            open_issues = issue_counts.get(road.id, 0)
            density = densities.get(road.id, 40.0)
            score = min(
                100.0,
                road.accident_count_year * 2.2 + open_issues * 4.5 + density * 0.35 + (100 - road.health_score) * 0.3,
            )
            factors = []
            if road.accident_count_year >= 10:
                factors.append(f"{road.accident_count_year} accidents in 12 months")
            if open_issues >= 3:
                factors.append(f"{open_issues} unresolved road issues")
            if density > 65:
                factors.append(f"Peak density {density:.0f}%")
            if road.health_score < 55:
                factors.append(f"Road health {road.health_score:.0f}/100")
            if not factors:
                factors.append("Aggregate risk factors within tolerance")
            mid = road.polyline[len(road.polyline) // 2] if road.polyline else [13.0827, 80.2707]
            spots.append(
                BlackSpot(
                    road_id=road.id,
                    road_name=road.name,
                    district=districts.get(road.district_id, ""),
                    lat=mid[0],
                    lng=mid[1],
                    accident_count=road.accident_count_year,
                    open_issues=open_issues,
                    avg_density=round(density, 1),
                    risk_score=round(score, 1),
                    rank=0,
                    factors=factors,
                )
            )
        spots.sort(key=lambda s: -s.risk_score)
        for i, s in enumerate(spots[:limit]):
            s.rank = i + 1
        return spots[:limit]


class TrendsResponse(BaseModel):
    granularity: str
    accidents: list[dict]
    road_issues: list[dict]
    complaints: list[dict]
    traffic: list[dict]
    weather_impact: list[dict]


@router.get("/trends", response_model=TrendsResponse)
def trends(granularity: str = "daily") -> TrendsResponse:
    """Daily / weekly / monthly aggregated platform trends."""
    days = {"daily": 30, "weekly": 84, "monthly": 365, "yearly": 365}.get(granularity, 30)
    since = _now() - timedelta(days=days)

    def bucket(dt: datetime) -> str:
        if granularity == "weekly":
            iso = dt.isocalendar()
            return f"{iso[0]}-W{iso[1]:02d}"
        if granularity in ("monthly", "yearly"):
            return dt.strftime("%Y-%m")
        return dt.date().isoformat()

    with SessionLocal() as session:
        accidents: dict[str, int] = {}
        for i in session.query(GovIncident).filter(GovIncident.occurred_at >= since, GovIncident.incident_type == "accident").all():
            accidents[bucket(i.occurred_at)] = accidents.get(bucket(i.occurred_at), 0) + 1

        issues: dict[str, int] = {}
        for i in session.query(GovRoadIssue).filter(GovRoadIssue.detected_at >= since).all():
            issues[bucket(i.detected_at)] = issues.get(bucket(i.detected_at), 0) + 1

        complaints: dict[str, int] = {}
        for c in session.query(GovComplaint).filter(GovComplaint.created_at >= since).all():
            complaints[bucket(c.created_at)] = complaints.get(bucket(c.created_at), 0) + 1

        traffic: dict[str, list[float]] = {}
        for s in session.query(GovTrafficSnapshot).filter(GovTrafficSnapshot.recorded_at >= since).all():
            traffic.setdefault(bucket(s.recorded_at), []).append(s.density_pct)

        weather: dict[str, list[float]] = {}
        for w in session.query(GovWeatherRecord).filter(GovWeatherRecord.recorded_at >= since).all():
            weather.setdefault(bucket(w.recorded_at), []).append(
                {"low": 5.0, "medium": 40.0, "high": 70.0, "critical": 95.0}[w.weather_risk]
            )

        def series(d: dict[str, int]) -> list[dict]:
            return [{"period": k, "count": d[k]} for k in sorted(d)]

        return TrendsResponse(
            granularity=granularity,
            accidents=series(accidents),
            road_issues=series(issues),
            complaints=series(complaints),
            traffic=[{"period": k, "avg_density": round(sum(v) / len(v), 1)} for k, v in sorted(traffic.items())],
            weather_impact=[{"period": k, "risk_index": round(sum(v) / len(v), 1)} for k, v in sorted(weather.items())],
        )


class RecommendationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    rec_type: str
    title: str
    reasoning: str
    road_id: str | None
    district_id: str | None
    priority: str
    confidence: float
    estimated_cost: float
    estimated_impact: str
    category: str
    status: str
    created_at: datetime


@router.get("/recommendations", response_model=list[RecommendationOut])
def list_recommendations(status: str | None = None, category: str | None = None) -> list[RecommendationOut]:
    priority_rank = {"critical": 0, "high": 1, "medium": 2, "low": 3}
    with SessionLocal() as session:
        q = session.query(GovRecommendation)
        if status:
            q = q.filter(GovRecommendation.status == status)
        if category:
            q = q.filter(GovRecommendation.category == category)
        rows = sorted(q.all(), key=lambda r: (priority_rank.get(r.priority, 4), -r.confidence))
        return [RecommendationOut.model_validate(r) for r in rows]


@router.post("/recommendations/{rec_id}/decide", response_model=RecommendationOut)
def decide_recommendation(rec_id: str, decision: str) -> RecommendationOut:
    if decision not in ("approved", "declined", "in_progress", "implemented"):
        raise HTTPException(status_code=400, detail="Invalid decision.")
    with SessionLocal() as session:
        rec = session.get(GovRecommendation, rec_id)
        if rec is None:
            raise HTTPException(status_code=404, detail="Recommendation not found.")
        rec.status = decision
        session.commit()
        session.refresh(rec)
        return RecommendationOut.model_validate(rec)


class DistrictComparison(BaseModel):
    district: str
    open_issues: int
    incidents_30d: int
    complaints_open: int
    avg_safety_score: float
    risk_level: str


@router.get("/district-comparison", response_model=list[DistrictComparison])
def district_comparison() -> list[DistrictComparison]:
    since = _now() - timedelta(days=30)
    with SessionLocal() as session:
        out: list[DistrictComparison] = []
        for d in session.query(GovDistrict).all():
            roads = session.query(GovRoad).filter(GovRoad.district_id == d.id).all()
            avg_safety = round(sum(r.safety_score for r in roads) / len(roads), 1) if roads else 0.0
            open_issues = session.query(GovRoadIssue).filter(
                GovRoadIssue.district_id == d.id,
                GovRoadIssue.status.in_(["open", "verified", "in_repair"]),
            ).count()
            incidents = session.query(GovIncident).filter(
                GovIncident.district_id == d.id, GovIncident.occurred_at >= since
            ).count()
            complaints = session.query(GovComplaint).filter(
                GovComplaint.district_id == d.id,
                GovComplaint.status.in_(["open", "assigned", "in_progress"]),
            ).count()
            level = "critical" if avg_safety < 45 else "high" if avg_safety < 58 else "medium" if avg_safety < 72 else "low"
            out.append(
                DistrictComparison(
                    district=d.name,
                    open_issues=open_issues,
                    incidents_30d=incidents,
                    complaints_open=complaints,
                    avg_safety_score=avg_safety,
                    risk_level=level,
                )
            )
        return sorted(out, key=lambda c: c.avg_safety_score)
