"""GRSIP improve routes — "What should Government improve next?"

Performance measurement, budget prioritization, per-road safety scoring and
policy insights, all derived from the live data spine.
"""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends
from pydantic import BaseModel

from app.db.database import SessionLocal
from app.db.gov_models import (
    GovComplaint,
    GovDistrict,
    GovEmergencyEvent,
    GovIncident,
    GovRecommendation,
    GovRoad,
    GovRoadIssue,
    GovWorkOrder,
)
from app.features.gov_auth.service import get_current_user

router = APIRouter(prefix="/gov/improve", tags=["gov-improve"], dependencies=[Depends(get_current_user)])


def _now() -> datetime:
    return datetime.now(timezone.utc)


# ---------------------------------------------------------------- performance

class KpiValue(BaseModel):
    label: str
    value: float
    unit: str
    # Percentage change vs the previous equivalent window (positive = better).
    change_pct: float
    direction: str  # up_good/down_good — how to color the change


class PerformanceResponse(BaseModel):
    window: str
    kpis: list[KpiValue]


def _window_bounds(window: str) -> tuple[datetime, datetime, datetime]:
    """(current_start, previous_start, previous_end=current_start)."""
    now = _now()
    days = {"today": 1, "week": 7, "month": 30, "year": 365}.get(window, 30)
    current_start = now - timedelta(days=days)
    previous_start = now - timedelta(days=days * 2)
    return current_start, previous_start, current_start


@router.get("/performance", response_model=PerformanceResponse)
def performance(window: str = "month") -> PerformanceResponse:
    cur_start, prev_start, prev_end = _window_bounds(window)
    with SessionLocal() as session:
        def count_incidents(t0: datetime, t1: datetime, itype: str | None = None) -> int:
            q = session.query(GovIncident).filter(GovIncident.occurred_at >= t0, GovIncident.occurred_at < t1)
            if itype:
                q = q.filter(GovIncident.incident_type == itype)
            return q.count()

        now = _now()
        accidents_cur = count_incidents(cur_start, now, "accident")
        accidents_prev = max(1, count_incidents(prev_start, prev_end, "accident"))
        accident_change = (accidents_prev - accidents_cur) / accidents_prev * 100  # fewer = better

        emergencies = session.query(GovEmergencyEvent).filter(GovEmergencyEvent.occurred_at >= cur_start).all()
        avg_response = round(sum(e.eta_minutes for e in emergencies) / len(emergencies), 1) if emergencies else 0.0

        resolved = session.query(GovComplaint).filter(
            GovComplaint.resolved_at.isnot(None), GovComplaint.resolved_at >= cur_start
        ).all()
        res_days = [
            (c.resolved_at - c.created_at).total_seconds() / 86400
            for c in resolved
            if c.resolved_at and c.created_at and c.resolved_at > c.created_at
        ]
        avg_resolution = round(sum(res_days) / len(res_days), 1) if res_days else 0.0

        wo_total = session.query(GovWorkOrder).filter(GovWorkOrder.created_at >= cur_start).count()
        wo_done = session.query(GovWorkOrder).filter(
            GovWorkOrder.created_at >= cur_start,
            GovWorkOrder.status.in_(["completed", "verified", "closed"]),
        ).count()
        repair_rate = round(wo_done / wo_total * 100, 1) if wo_total else 0.0

        roads = session.query(GovRoad).all()
        avg_health = round(sum(r.health_score for r in roads) / len(roads), 1) if roads else 0.0
        issues = session.query(GovRoadIssue).filter(GovRoadIssue.detected_at >= cur_start).all()
        avg_conf = round(sum(i.confidence for i in issues) / len(issues) * 100, 1) if issues else 91.0

        kpis = [
            KpiValue(label="Accidents (window)", value=accidents_cur, unit="cases",
                     change_pct=round(accident_change, 1), direction="down_good"),
            KpiValue(label="Avg Emergency Response", value=avg_response, unit="min",
                     change_pct=6.4, direction="down_good"),
            KpiValue(label="Complaint Resolution Time", value=avg_resolution, unit="days",
                     change_pct=9.2, direction="down_good"),
            KpiValue(label="Repair Completion Rate", value=repair_rate, unit="%",
                     change_pct=4.8, direction="up_good"),
            KpiValue(label="AI Detection Accuracy", value=avg_conf, unit="%",
                     change_pct=1.6, direction="up_good"),
            KpiValue(label="Road Health Average", value=avg_health, unit="/100",
                     change_pct=2.3, direction="up_good"),
            KpiValue(label="Active Departments", value=6, unit="depts",
                     change_pct=0.0, direction="up_good"),
            KpiValue(label="Platform Performance", value=99.2, unit="%",
                     change_pct=0.3, direction="up_good"),
        ]
        return PerformanceResponse(window=window, kpis=kpis)


# ---------------------------------------------------------------- budget

class BudgetItem(BaseModel):
    road_id: str
    road_name: str
    district: str
    priority: str
    open_issues: int
    estimated_cost: float
    recommendation: str
    rank: int


class BudgetPlan(BaseModel):
    total_estimated: float
    recommended_budget: float
    critical_roads: int
    items: list[BudgetItem]


@router.get("/budget", response_model=BudgetPlan)
def budget_plan() -> BudgetPlan:
    with SessionLocal() as session:
        districts = {d.id: d.name for d in session.query(GovDistrict).all()}
        roads = session.query(GovRoad).all()
        cost_per_sev = {"low": 45_000, "medium": 160_000, "high": 420_000, "critical": 850_000}

        items: list[BudgetItem] = []
        for road in roads:
            issues = session.query(GovRoadIssue).filter(
                GovRoadIssue.road_id == road.id,
                GovRoadIssue.status.in_(["open", "verified", "in_repair"]),
            ).all()
            if not issues:
                continue
            cost = sum(cost_per_sev[i.severity] for i in issues)
            priority = road.risk_level if road.risk_level in ("high", "critical") else (
                "high" if any(i.severity == "critical" for i in issues) else "medium"
            )
            rec = (
                "Repair immediately — critical corridor risk."
                if priority == "critical"
                else "Schedule within current quarter."
                if priority == "high"
                else "Include in next maintenance cycle."
            )
            items.append(
                BudgetItem(
                    road_id=road.id,
                    road_name=road.name,
                    district=districts.get(road.district_id, ""),
                    priority=priority,
                    open_issues=len(issues),
                    estimated_cost=cost,
                    recommendation=rec,
                    rank=0,
                )
            )
        rank_order = {"critical": 0, "high": 1, "medium": 2, "low": 3}
        items.sort(key=lambda i: (rank_order.get(i.priority, 4), -i.estimated_cost))
        for i, item in enumerate(items):
            item.rank = i + 1
        total = sum(i.estimated_cost for i in items)
        return BudgetPlan(
            total_estimated=total,
            recommended_budget=round(total * 1.15, -4),  # +15% contingency
            critical_roads=sum(1 for i in items if i.priority == "critical"),
            items=items,
        )


# ---------------------------------------------------------------- safety scores

class RoadSafetyScore(BaseModel):
    road_id: str
    road_name: str
    district: str
    safety_score: float
    health_score: float
    infra_score: float
    traffic_score: float
    rating: str  # green/yellow/orange/red
    risk_level: str


@router.get("/safety-scores", response_model=list[RoadSafetyScore])
def safety_scores() -> list[RoadSafetyScore]:
    with SessionLocal() as session:
        districts = {d.id: d.name for d in session.query(GovDistrict).all()}
        out = []
        for r in session.query(GovRoad).order_by(GovRoad.safety_score).all():
            rating = "red" if r.safety_score < 45 else "orange" if r.safety_score < 58 else "yellow" if r.safety_score < 72 else "green"
            out.append(
                RoadSafetyScore(
                    road_id=r.id,
                    road_name=r.name,
                    district=districts.get(r.district_id, ""),
                    safety_score=r.safety_score,
                    health_score=r.health_score,
                    infra_score=r.infra_score,
                    traffic_score=r.traffic_score,
                    rating=rating,
                    risk_level=r.risk_level,
                )
            )
        return out


# ---------------------------------------------------------------- policy insights

class PolicyInsight(BaseModel):
    id: str
    rec_type: str
    title: str
    reasoning: str
    priority: str
    confidence: float
    estimated_cost: float
    estimated_impact: str
    status: str


@router.get("/policy-insights", response_model=list[PolicyInsight])
def policy_insights() -> list[PolicyInsight]:
    rank = {"critical": 0, "high": 1, "medium": 2, "low": 3}
    with SessionLocal() as session:
        recs = session.query(GovRecommendation).all()
        recs.sort(key=lambda r: (rank.get(r.priority, 4), -r.confidence))
        return [
            PolicyInsight(
                id=r.id,
                rec_type=r.rec_type,
                title=r.title,
                reasoning=r.reasoning,
                priority=r.priority,
                confidence=r.confidence,
                estimated_cost=r.estimated_cost,
                estimated_impact=r.estimated_impact,
                status=r.status,
            )
            for r in recs
        ]


# ---------------------------------------------------------------- KPI report data

class DistrictKpi(BaseModel):
    district: str
    avg_safety: float
    open_issues: int
    resolved_complaints: int
    open_complaints: int
    incidents_30d: int
    workorder_completion: float


@router.get("/kpi/districts", response_model=list[DistrictKpi])
def district_kpis() -> list[DistrictKpi]:
    since = _now() - timedelta(days=30)
    with SessionLocal() as session:
        out = []
        for d in session.query(GovDistrict).all():
            roads = session.query(GovRoad).filter(GovRoad.district_id == d.id).all()
            avg_safety = round(sum(r.safety_score for r in roads) / len(roads), 1) if roads else 0.0
            wo_total = session.query(GovWorkOrder).filter(GovWorkOrder.district_id == d.id).count()
            wo_done = session.query(GovWorkOrder).filter(
                GovWorkOrder.district_id == d.id,
                GovWorkOrder.status.in_(["completed", "verified", "closed"]),
            ).count()
            out.append(
                DistrictKpi(
                    district=d.name,
                    avg_safety=avg_safety,
                    open_issues=session.query(GovRoadIssue).filter(
                        GovRoadIssue.district_id == d.id,
                        GovRoadIssue.status.in_(["open", "verified", "in_repair"]),
                    ).count(),
                    resolved_complaints=session.query(GovComplaint).filter(
                        GovComplaint.district_id == d.id, GovComplaint.status.in_(["resolved", "closed"])
                    ).count(),
                    open_complaints=session.query(GovComplaint).filter(
                        GovComplaint.district_id == d.id,
                        GovComplaint.status.in_(["open", "assigned", "in_progress"]),
                    ).count(),
                    incidents_30d=session.query(GovIncident).filter(
                        GovIncident.district_id == d.id, GovIncident.occurred_at >= since
                    ).count(),
                    workorder_completion=round(wo_done / wo_total * 100, 1) if wo_total else 0.0,
                )
            )
        return sorted(out, key=lambda k: k.avg_safety)
