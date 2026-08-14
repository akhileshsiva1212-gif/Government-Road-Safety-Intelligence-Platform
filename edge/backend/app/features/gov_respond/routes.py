"""GRSIP respond routes — emergency response, complaints, work orders, incidents,
notification center and respond-level statistics/analytics."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import func

from app.db.database import SessionLocal
from app.db.gov_models import (
    GovComplaint,
    GovDepartment,
    GovEmergencyEvent,
    GovIncident,
    GovNotification,
    GovWorkOrder,
)
from app.features.gov_auth.service import get_current_user
from app.features.gov_respond.schemas import (
    ComplaintCreate,
    ComplaintOut,
    ComplaintUpdate,
    EmergencyOut,
    EmergencyReport,
    IncidentOut,
    NotificationOut,
    WorkOrderOut,
    WorkOrderUpdate,
)
from app.features.gov_respond.service import create_emergency, notify

router = APIRouter(prefix="/gov/respond", tags=["gov-respond"], dependencies=[Depends(get_current_user)])


def _now() -> datetime:
    return datetime.now(timezone.utc)


# ---------------------------------------------------------------- statistics

class RespondStats(BaseModel):
    active_incidents: int
    open_complaints: int
    pending_work_orders: int
    active_emergencies: int
    notifications_today: int
    avg_response_minutes: float


@router.get("/stats", response_model=RespondStats)
def respond_stats() -> RespondStats:
    with SessionLocal() as session:
        today_start = _now().replace(hour=0, minute=0, second=0, microsecond=0)
        active_incidents = session.query(GovIncident).filter(GovIncident.status.in_(["open", "verifying", "responding"])).count()
        open_complaints = session.query(GovComplaint).filter(GovComplaint.status.in_(["open", "assigned", "in_progress"])).count()
        pending_wo = session.query(GovWorkOrder).filter(GovWorkOrder.status.in_(["created", "assigned", "in_progress"])).count()
        active_emg = session.query(GovEmergencyEvent).filter(GovEmergencyEvent.status.in_(["detected", "dispatched", "responding"])).count()
        notif_today = session.query(GovNotification).filter(GovNotification.created_at >= today_start).count()
        etas = [e.eta_minutes for e in session.query(GovEmergencyEvent).all() if e.eta_minutes]
        avg_eta = round(sum(etas) / len(etas), 1) if etas else 0.0
        return RespondStats(
            active_incidents=active_incidents,
            open_complaints=open_complaints,
            pending_work_orders=pending_wo,
            active_emergencies=active_emg,
            notifications_today=notif_today,
            avg_response_minutes=avg_eta,
        )


# ---------------------------------------------------------------- emergencies

@router.get("/emergencies", response_model=list[EmergencyOut])
def list_emergencies(active_only: bool = False, limit: int = 100) -> list[EmergencyOut]:
    with SessionLocal() as session:
        q = session.query(GovEmergencyEvent).order_by(GovEmergencyEvent.occurred_at.desc())
        if active_only:
            q = q.filter(GovEmergencyEvent.status.in_(["detected", "dispatched", "responding"]))
        return [EmergencyOut.model_validate(e) for e in q.limit(min(limit, 300)).all()]


@router.post("/emergencies", response_model=EmergencyOut)
def report_emergency(body: EmergencyReport) -> EmergencyOut:
    """Register a manually reported emergency (upload/officer workflow)."""
    with SessionLocal() as session:
        emergency = create_emergency(
            session,
            emergency_type=body.emergency_type,
            severity=body.severity,
            lat=body.lat,
            lng=body.lng,
            description=body.description,
            source="manual_report",
            road_id=body.road_id,
        )
        session.commit()
        session.refresh(emergency)
        return EmergencyOut.model_validate(emergency)


@router.post("/emergencies/{emergency_id}/resolve", response_model=EmergencyOut)
def resolve_emergency(emergency_id: str) -> EmergencyOut:
    with SessionLocal() as session:
        emergency = session.get(GovEmergencyEvent, emergency_id)
        if emergency is None:
            raise HTTPException(status_code=404, detail="Emergency not found.")
        emergency.status = "resolved"
        emergency.resolved_at = _now()
        emergency.dispatch_log = [*emergency.dispatch_log, {
            "at": _now().isoformat(), "unit": "Control Room", "action": "Marked resolved by officer",
        }]
        session.commit()
        session.refresh(emergency)
        return EmergencyOut.model_validate(emergency)


# ---------------------------------------------------------------- complaints

@router.get("/complaints", response_model=list[ComplaintOut])
def list_complaints(
    status: str | None = None,
    source: str | None = None,
    priority: str | None = None,
    district_id: str | None = None,
    limit: int = 200,
) -> list[ComplaintOut]:
    with SessionLocal() as session:
        q = session.query(GovComplaint).order_by(GovComplaint.created_at.desc())
        if status:
            q = q.filter(GovComplaint.status == status)
        if source:
            q = q.filter(GovComplaint.source == source)
        if priority:
            q = q.filter(GovComplaint.priority == priority)
        if district_id:
            q = q.filter(GovComplaint.district_id == district_id)
        return [ComplaintOut.model_validate(c) for c in q.limit(min(limit, 500)).all()]


@router.post("/complaints", response_model=ComplaintOut)
def create_complaint(body: ComplaintCreate) -> ComplaintOut:
    with SessionLocal() as session:
        count = session.query(GovComplaint).count()
        complaint = GovComplaint(
            ref_no=f"CMP-2026-{count + 201:04d}",
            title=body.title,
            description=body.description,
            category=body.category,
            source=body.source,
            priority=body.priority,
            road_id=body.road_id,
            district_id=body.district_id,
            lat=body.lat,
            lng=body.lng,
            citizen_name=body.citizen_name,
            status="open",
        )
        session.add(complaint)
        notify(
            session,
            category="complaint",
            title="New complaint registered",
            body=f"{complaint.ref_no}: {complaint.title}",
            severity="warning" if body.priority in ("high", "critical") else "info",
            link="/respond/complaints",
        )
        session.commit()
        session.refresh(complaint)
        return ComplaintOut.model_validate(complaint)


@router.patch("/complaints/{complaint_id}", response_model=ComplaintOut)
def update_complaint(complaint_id: str, body: ComplaintUpdate) -> ComplaintOut:
    with SessionLocal() as session:
        complaint = session.get(GovComplaint, complaint_id)
        if complaint is None:
            raise HTTPException(status_code=404, detail="Complaint not found.")
        if body.status:
            complaint.status = body.status
            if body.status in ("resolved", "closed") and complaint.resolved_at is None:
                complaint.resolved_at = _now()
        if body.assigned_to is not None:
            complaint.assigned_to = body.assigned_to
            if complaint.status == "open":
                complaint.status = "assigned"
        if body.priority:
            complaint.priority = body.priority
        session.commit()
        session.refresh(complaint)
        return ComplaintOut.model_validate(complaint)


# ---------------------------------------------------------------- work orders

@router.get("/work-orders", response_model=list[WorkOrderOut])
def list_work_orders(status: str | None = None, priority: str | None = None, limit: int = 200) -> list[WorkOrderOut]:
    with SessionLocal() as session:
        q = session.query(GovWorkOrder).order_by(GovWorkOrder.created_at.desc())
        if status:
            q = q.filter(GovWorkOrder.status == status)
        if priority:
            q = q.filter(GovWorkOrder.priority == priority)
        return [WorkOrderOut.model_validate(w) for w in q.limit(min(limit, 500)).all()]


@router.patch("/work-orders/{wo_id}", response_model=WorkOrderOut)
def update_work_order(wo_id: str, body: WorkOrderUpdate) -> WorkOrderOut:
    with SessionLocal() as session:
        wo = session.get(GovWorkOrder, wo_id)
        if wo is None:
            raise HTTPException(status_code=404, detail="Work order not found.")
        if body.status:
            wo.status = body.status
            if body.status in ("completed", "verified", "closed") and wo.completed_at is None:
                wo.completed_at = _now()
            notify(
                session,
                category="repair",
                title="Work order updated",
                body=f"{wo.ref_no} moved to {body.status.replace('_', ' ')}.",
                link="/respond/workorders",
            )
        if body.assigned_engineer is not None:
            wo.assigned_engineer = body.assigned_engineer
            if wo.status == "created":
                wo.status = "assigned"
        if body.priority:
            wo.priority = body.priority
        session.commit()
        session.refresh(wo)
        return WorkOrderOut.model_validate(wo)


# ---------------------------------------------------------------- incidents

@router.get("/incidents", response_model=list[IncidentOut])
def list_incidents(
    status: str | None = None,
    incident_type: str | None = None,
    severity: str | None = None,
    limit: int = 200,
) -> list[IncidentOut]:
    with SessionLocal() as session:
        q = session.query(GovIncident).order_by(GovIncident.occurred_at.desc())
        if status:
            q = q.filter(GovIncident.status == status)
        if incident_type:
            q = q.filter(GovIncident.incident_type == incident_type)
        if severity:
            q = q.filter(GovIncident.severity == severity)
        return [IncidentOut.model_validate(i) for i in q.limit(min(limit, 500)).all()]


@router.post("/incidents/{incident_id}/advance", response_model=IncidentOut)
def advance_incident(incident_id: str) -> IncidentOut:
    """Advance an incident along open → verifying → responding → resolved."""
    order = ["open", "verifying", "responding", "resolved"]
    with SessionLocal() as session:
        incident = session.get(GovIncident, incident_id)
        if incident is None:
            raise HTTPException(status_code=404, detail="Incident not found.")
        if incident.status in ("resolved", "closed"):
            raise HTTPException(status_code=400, detail="Incident already resolved.")
        idx = order.index(incident.status) if incident.status in order else 0
        incident.status = order[min(idx + 1, len(order) - 1)]
        label = {"verifying": "Verified", "responding": "Response dispatched", "resolved": "Resolved"}.get(incident.status, incident.status)
        incident.timeline = [*incident.timeline, {"at": _now().isoformat(), "label": label, "detail": "Updated from Respond console"}]
        if incident.status == "resolved":
            incident.resolved_at = _now()
        session.commit()
        session.refresh(incident)
        return IncidentOut.model_validate(incident)


# ---------------------------------------------------------------- notifications

@router.get("/notifications", response_model=list[NotificationOut])
def list_notifications(unread_only: bool = False, category: str | None = None, limit: int = 50) -> list[NotificationOut]:
    with SessionLocal() as session:
        q = session.query(GovNotification).order_by(GovNotification.created_at.desc())
        if unread_only:
            q = q.filter(GovNotification.read.is_(False))
        if category:
            q = q.filter(GovNotification.category == category)
        return [NotificationOut.model_validate(n) for n in q.limit(min(limit, 200)).all()]


@router.post("/notifications/read-all")
def mark_all_read() -> dict:
    with SessionLocal() as session:
        updated = session.query(GovNotification).filter(GovNotification.read.is_(False)).update({"read": True})
        session.commit()
        return {"updated": updated}


@router.post("/notifications/{notification_id}/read", response_model=NotificationOut)
def mark_read(notification_id: str) -> NotificationOut:
    with SessionLocal() as session:
        n = session.get(GovNotification, notification_id)
        if n is None:
            raise HTTPException(status_code=404, detail="Notification not found.")
        n.read = True
        session.commit()
        session.refresh(n)
        return NotificationOut.model_validate(n)


# ---------------------------------------------------------------- analytics

class RespondAnalytics(BaseModel):
    resolution_by_day: list[dict]
    complaints_by_status: list[dict]
    workorders_by_status: list[dict]
    incidents_by_type: list[dict]
    department_performance: list[dict]


@router.get("/analytics", response_model=RespondAnalytics)
def respond_analytics(days: int = 30) -> RespondAnalytics:
    since = _now() - timedelta(days=min(days, 90))
    with SessionLocal() as session:
        # Daily created vs resolved complaints.
        by_day: dict[str, dict] = {}
        for c in session.query(GovComplaint).filter(GovComplaint.created_at >= since).all():
            day = c.created_at.date().isoformat()
            by_day.setdefault(day, {"date": day, "created": 0, "resolved": 0})
            by_day[day]["created"] += 1
        for c in session.query(GovComplaint).filter(GovComplaint.resolved_at.isnot(None), GovComplaint.resolved_at >= since).all():
            day = c.resolved_at.date().isoformat()
            by_day.setdefault(day, {"date": day, "created": 0, "resolved": 0})
            by_day[day]["resolved"] += 1

        complaints_by_status = [
            {"status": s, "count": n}
            for s, n in session.query(GovComplaint.status, func.count()).group_by(GovComplaint.status).all()
        ]
        workorders_by_status = [
            {"status": s, "count": n}
            for s, n in session.query(GovWorkOrder.status, func.count()).group_by(GovWorkOrder.status).all()
        ]
        incidents_by_type = [
            {"type": t, "count": n}
            for t, n in session.query(GovIncident.incident_type, func.count()).group_by(GovIncident.incident_type).all()
        ]

        departments = session.query(GovDepartment).all()
        dept_perf = []
        for d in departments:
            total = session.query(GovWorkOrder).filter(GovWorkOrder.department_id == d.id).count()
            done = session.query(GovWorkOrder).filter(
                GovWorkOrder.department_id == d.id,
                GovWorkOrder.status.in_(["completed", "verified", "closed"]),
            ).count()
            dept_perf.append({
                "department": d.name,
                "code": d.code,
                "total_orders": total,
                "completed": done,
                "completion_rate": round(done / total * 100, 1) if total else 0.0,
            })

        return RespondAnalytics(
            resolution_by_day=sorted(by_day.values(), key=lambda r: r["date"]),
            complaints_by_status=complaints_by_status,
            workorders_by_status=workorders_by_status,
            incidents_by_type=incidents_by_type,
            department_performance=dept_perf,
        )
