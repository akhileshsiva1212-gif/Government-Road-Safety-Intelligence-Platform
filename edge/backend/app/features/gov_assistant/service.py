"""GRSIP assistant service — intent matching + DB-grounded answers.

No LLM: officer questions are matched against a set of intents (keyword/regex)
and answered from live platform data. Unknown questions get a professional
decline listing what the assistant can do — the assistant never invents facts.
"""

from __future__ import annotations

import re
from datetime import datetime, timedelta, timezone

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
    GovWeatherRecord,
    GovWorkOrder,
)


class AssistantAnswer(BaseModel):
    intent: str
    answer: str
    # Structured rows the UI renders as a mini table under the text.
    rows: list[dict] = []
    row_columns: list[str] = []
    link: str | None = None
    link_label: str | None = None


def _now() -> datetime:
    return datetime.now(timezone.utc)


# ---------------------------------------------------------------- intents

def _dangerous_roads(_: str) -> AssistantAnswer:
    with SessionLocal() as session:
        districts = {d.id: d.name for d in session.query(GovDistrict).all()}
        roads = session.query(GovRoad).order_by(GovRoad.safety_score).limit(5).all()
        top = roads[0]
        return AssistantAnswer(
            intent="dangerous_roads",
            answer=(
                f"The highest-risk corridor today is {top.name} ({districts.get(top.district_id, '')}) with a safety "
                f"score of {top.safety_score}/100 and {top.accident_count_year} accidents in the last 12 months. "
                f"The five highest-risk roads are listed below."
            ),
            rows=[
                {
                    "Road": r.name,
                    "District": districts.get(r.district_id, ""),
                    "Safety": f"{r.safety_score}/100",
                    "Risk": r.risk_level,
                    "Accidents (12m)": r.accident_count_year,
                }
                for r in roads
            ],
            row_columns=["Road", "District", "Safety", "Risk", "Accidents (12m)"],
            link="/analyze/risk",
            link_label="Open Risk Assessment",
        )


def _pending_complaints(_: str) -> AssistantAnswer:
    with SessionLocal() as session:
        open_q = session.query(GovComplaint).filter(GovComplaint.status.in_(["open", "assigned", "in_progress"]))
        total = open_q.count()
        critical = open_q.filter(GovComplaint.priority.in_(["high", "critical"])).count()
        latest = open_q.order_by(GovComplaint.created_at.desc()).limit(5).all()
        return AssistantAnswer(
            intent="pending_complaints",
            answer=(
                f"There are {total} pending complaints across the city, of which {critical} are high or critical "
                f"priority. The most recent are listed below."
            ),
            rows=[
                {"Ref": c.ref_no, "Title": c.title, "Priority": c.priority, "Status": c.status.replace("_", " ")}
                for c in latest
            ],
            row_columns=["Ref", "Title", "Priority", "Status"],
            link="/respond/complaints",
            link_label="Open Complaint System",
        )


def _accident_hotspots(_: str) -> AssistantAnswer:
    with SessionLocal() as session:
        since = _now() - timedelta(days=1)
        districts = {d.id: d.name for d in session.query(GovDistrict).all()}
        recent = (
            session.query(GovIncident)
            .filter(GovIncident.incident_type == "accident", GovIncident.occurred_at >= since)
            .order_by(GovIncident.occurred_at.desc())
            .all()
        )
        roads = {r.id: r for r in session.query(GovRoad).all()}
        if not recent:
            top_roads = sorted(roads.values(), key=lambda r: -r.accident_count_year)[:5]
            return AssistantAnswer(
                intent="accident_hotspots",
                answer=(
                    "No accidents have been registered in the last 24 hours. Based on 12-month history, "
                    "these corridors remain the primary accident hotspots."
                ),
                rows=[
                    {"Road": r.name, "District": districts.get(r.district_id, ""), "Accidents (12m)": r.accident_count_year}
                    for r in top_roads
                ],
                row_columns=["Road", "District", "Accidents (12m)"],
                link="/analyze/blackspots",
                link_label="Open Black Spot Intelligence",
            )
        return AssistantAnswer(
            intent="accident_hotspots",
            answer=f"{len(recent)} accident(s) registered in the last 24 hours:",
            rows=[
                {
                    "Ref": i.ref_no,
                    "Location": roads.get(i.road_id).name if i.road_id in roads else "—",
                    "Severity": i.severity,
                    "Status": i.status,
                }
                for i in recent[:6]
            ],
            row_columns=["Ref", "Location", "Severity", "Status"],
            link="/respond/incidents",
            link_label="Open Incident Management",
        )


def _roads_needing_repair(_: str) -> AssistantAnswer:
    with SessionLocal() as session:
        districts = {d.id: d.name for d in session.query(GovDistrict).all()}
        rows = []
        for road in session.query(GovRoad).order_by(GovRoad.health_score).limit(5).all():
            open_issues = session.query(GovRoadIssue).filter(
                GovRoadIssue.road_id == road.id,
                GovRoadIssue.status.in_(["open", "verified", "in_repair"]),
            ).count()
            rows.append(
                {
                    "Road": road.name,
                    "District": districts.get(road.district_id, ""),
                    "Health": f"{road.health_score}/100",
                    "Open Issues": open_issues,
                }
            )
        return AssistantAnswer(
            intent="roads_needing_repair",
            answer="These corridors have the lowest road-health scores and should be prioritized for repair:",
            rows=rows,
            row_columns=["Road", "District", "Health", "Open Issues"],
            link="/improve/budget",
            link_label="Open Budget Planning",
        )


def _funding_priority(_: str) -> AssistantAnswer:
    with SessionLocal() as session:
        districts = {d.id: d.name for d in session.query(GovDistrict).all()}
        cost_per_sev = {"low": 45_000, "medium": 160_000, "high": 420_000, "critical": 850_000}
        entries = []
        for road in session.query(GovRoad).all():
            issues = session.query(GovRoadIssue).filter(
                GovRoadIssue.road_id == road.id,
                GovRoadIssue.status.in_(["open", "verified", "in_repair"]),
            ).all()
            if issues:
                cost = sum(cost_per_sev[i.severity] for i in issues)
                entries.append((road, cost, len(issues)))
        entries.sort(key=lambda e: ({"critical": 0, "high": 1, "medium": 2, "low": 3}.get(e[0].risk_level, 4), -e[1]))
        top = entries[:5]
        return AssistantAnswer(
            intent="funding_priority",
            answer="Recommended funding order (risk level first, then estimated repair cost):",
            rows=[
                {
                    "Rank": i + 1,
                    "Road": r.name,
                    "District": districts.get(r.district_id, ""),
                    "Risk": r.risk_level,
                    "Est. Cost": f"₹{cost:,.0f}",
                }
                for i, (r, cost, _n) in enumerate(top)
            ],
            row_columns=["Rank", "Road", "District", "Risk", "Est. Cost"],
            link="/improve/budget",
            link_label="Open Budget Planning",
        )


def _district_repair(_: str) -> AssistantAnswer:
    with SessionLocal() as session:
        counts: list[tuple[str, int, float]] = []
        for d in session.query(GovDistrict).all():
            open_issues = session.query(GovRoadIssue).filter(
                GovRoadIssue.district_id == d.id,
                GovRoadIssue.status.in_(["open", "verified", "in_repair"]),
            ).count()
            roads = session.query(GovRoad).filter(GovRoad.district_id == d.id).all()
            avg_safety = sum(r.safety_score for r in roads) / len(roads) if roads else 100.0
            counts.append((d.name, open_issues, avg_safety))
        counts.sort(key=lambda c: (c[2], -c[1]))
        top = counts[0]
        return AssistantAnswer(
            intent="district_repair",
            answer=(
                f"{top[0]} zone needs the most immediate attention — average road safety {top[2]:.1f}/100 with "
                f"{top[1]} unresolved issues. Zone ranking below."
            ),
            rows=[
                {"Zone": name, "Avg Safety": f"{safety:.1f}", "Open Issues": issues}
                for name, issues, safety in counts[:6]
            ],
            row_columns=["Zone", "Avg Safety", "Open Issues"],
            link="/analyze/risk",
            link_label="Open Risk Assessment",
        )


def _emergencies(_: str) -> AssistantAnswer:
    with SessionLocal() as session:
        active = (
            session.query(GovEmergencyEvent)
            .filter(GovEmergencyEvent.status.in_(["detected", "dispatched", "responding"]))
            .order_by(GovEmergencyEvent.occurred_at.desc())
            .all()
        )
        if not active:
            return AssistantAnswer(
                intent="emergencies",
                answer="There are no active emergency cases at this time. All previously registered emergencies have been resolved.",
                link="/respond/emergency",
                link_label="Open Emergency Response",
            )
        return AssistantAnswer(
            intent="emergencies",
            answer=f"{len(active)} active emergency case(s):",
            rows=[
                {
                    "Ref": e.ref_no,
                    "Type": e.emergency_type.replace("_", " "),
                    "Severity": e.severity,
                    "Status": e.status,
                    "ETA": f"{e.eta_minutes} min",
                }
                for e in active[:6]
            ],
            row_columns=["Ref", "Type", "Severity", "Status", "ETA"],
            link="/respond/emergency",
            link_label="Open Emergency Response",
        )


def _weather(_: str) -> AssistantAnswer:
    with SessionLocal() as session:
        record = session.query(GovWeatherRecord).order_by(GovWeatherRecord.recorded_at.desc()).first()
        if record is None:
            return AssistantAnswer(
                intent="weather",
                answer="No weather observation is available yet. The environment service fetches Chennai conditions every 30 minutes once online.",
                link="/monitor/environment",
                link_label="Open Environment Monitoring",
            )
        return AssistantAnswer(
            intent="weather",
            answer=(
                f"Current Chennai conditions: {record.condition.replace('_', ' ')}, {record.temperature_c:.0f}°C, "
                f"humidity {record.humidity_pct:.0f}%, wind {record.wind_kph:.0f} km/h, visibility "
                f"{record.visibility_km:.1f} km. Weather risk to the road network is rated {record.weather_risk}."
            ),
            link="/monitor/environment",
            link_label="Open Environment Monitoring",
        )


def _work_orders(_: str) -> AssistantAnswer:
    with SessionLocal() as session:
        pending = (
            session.query(GovWorkOrder)
            .filter(GovWorkOrder.status.in_(["created", "assigned", "in_progress"]))
            .order_by(GovWorkOrder.created_at.desc())
            .all()
        )
        overdue = [w for w in pending if w.deadline and w.deadline < _now()]
        return AssistantAnswer(
            intent="work_orders",
            answer=(
                f"{len(pending)} work orders are pending, {len(overdue)} of which are past their deadline. "
                f"Most recent below."
            ),
            rows=[
                {"Ref": w.ref_no, "Title": w.title[:60], "Priority": w.priority, "Status": w.status.replace("_", " ")}
                for w in pending[:5]
            ],
            row_columns=["Ref", "Title", "Priority", "Status"],
            link="/respond/workorders",
            link_label="Open Work Orders",
        )


def _recommendations(_: str) -> AssistantAnswer:
    rank = {"critical": 0, "high": 1, "medium": 2, "low": 3}
    with SessionLocal() as session:
        recs = [r for r in session.query(GovRecommendation).all() if r.status == "proposed"]
        recs.sort(key=lambda r: (rank.get(r.priority, 4), -r.confidence))
        return AssistantAnswer(
            intent="recommendations",
            answer=f"{len(recs)} AI recommendations are awaiting government decision. Top proposals:",
            rows=[
                {
                    "Title": r.title,
                    "Priority": r.priority,
                    "Confidence": f"{r.confidence * 100:.0f}%",
                    "Est. Cost": f"₹{r.estimated_cost:,.0f}",
                }
                for r in recs[:5]
            ],
            row_columns=["Title", "Priority", "Confidence", "Est. Cost"],
            link="/analyze/recommendations",
            link_label="Open AI Recommendations",
        )


def _summary(_: str) -> AssistantAnswer:
    with SessionLocal() as session:
        roads = session.query(GovRoad).count()
        open_issues = session.query(GovRoadIssue).filter(GovRoadIssue.status.in_(["open", "verified", "in_repair"])).count()
        open_complaints = session.query(GovComplaint).filter(GovComplaint.status.in_(["open", "assigned", "in_progress"])).count()
        active_incidents = session.query(GovIncident).filter(GovIncident.status.in_(["open", "verifying", "responding"])).count()
        active_emg = session.query(GovEmergencyEvent).filter(GovEmergencyEvent.status.in_(["detected", "dispatched", "responding"])).count()
        avg_safety = session.query(GovRoad).all()
        avg = sum(r.safety_score for r in avg_safety) / len(avg_safety) if avg_safety else 0
        return AssistantAnswer(
            intent="summary",
            answer=(
                f"City status: {roads} corridors monitored with an average safety score of {avg:.1f}/100. "
                f"Currently {open_issues} unresolved road issues, {open_complaints} pending complaints, "
                f"{active_incidents} live incidents and {active_emg} active emergencies."
            ),
            link="/",
            link_label="Open Home Portal",
        )


INTENTS: list[tuple[re.Pattern, object, str]] = [
    (re.compile(r"danger|risk\w*\s+road|most\s+risky|unsafe\s+road|worst\s+road", re.I), _dangerous_roads,
     "Which road is most dangerous today?"),
    (re.compile(r"complaint", re.I), _pending_complaints, "Which complaints are pending?"),
    (re.compile(r"hotspot|black\s*spot|accident.*(today|recent|where)|recent\s+accident", re.I), _accident_hotspots,
     "Show today's accident hotspots"),
    (re.compile(r"repair|fix|maintenance|damaged\s+road|road.*condition", re.I), _roads_needing_repair,
     "Show roads requiring immediate repair"),
    (re.compile(r"fund|budget|invest|money|cost|spend", re.I), _funding_priority,
     "Which roads should receive funding first?"),
    (re.compile(r"district|zone|area.*(worst|attention|repair)", re.I), _district_repair,
     "Which district needs immediate attention?"),
    (re.compile(r"emergenc|ambulance|sos|108", re.I), _emergencies, "Show active emergencies"),
    (re.compile(r"weather|rain|fog|flood|visibilit", re.I), _weather, "What are the current weather conditions?"),
    (re.compile(r"work\s*order|engineer|pending\s+task", re.I), _work_orders, "Show pending work orders"),
    (re.compile(r"recommend|suggest|advice|action|policy", re.I), _recommendations,
     "What does the AI recommend?"),
    (re.compile(r"summar|status|overview|city|report\s+today|how.*doing", re.I), _summary,
     "Give me a city status summary"),
]

SUGGESTED_QUESTIONS = [prompt for _, _, prompt in INTENTS[:8]]


def ask(question: str) -> AssistantAnswer:
    """Match the question to an intent and answer from platform data."""
    q = question.strip()
    for pattern, handler, _prompt in INTENTS:
        if pattern.search(q):
            return handler(q)  # type: ignore[operator]
    capabilities = "; ".join(SUGGESTED_QUESTIONS[:5])
    return AssistantAnswer(
        intent="unknown",
        answer=(
            "I can only answer from verified platform data, and this question falls outside my current coverage. "
            f"I can help with, for example: {capabilities}."
        ),
    )
