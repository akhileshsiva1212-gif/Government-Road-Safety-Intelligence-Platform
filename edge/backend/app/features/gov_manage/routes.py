"""GRSIP manage routes — city overview, departments, fleet, assets, users."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict
from sqlalchemy import func

from app.db.database import SessionLocal
from app.db.gov_models import (
    GovAsset,
    GovAuditLog,
    GovCamera,
    GovComplaint,
    GovDepartment,
    GovDistrict,
    GovEmergencyEvent,
    GovFleetVehicle,
    GovIncident,
    GovRoad,
    GovRoadIssue,
    GovUser,
    GovWorkOrder,
)
from app.features.gov_auth.service import ROLE_LABELS, get_current_user, require_role

router = APIRouter(prefix="/gov/manage", tags=["gov-manage"], dependencies=[Depends(get_current_user)])


def _now() -> datetime:
    return datetime.now(timezone.utc)


# ---------------------------------------------------------------- stats

class ManageStats(BaseModel):
    roads: int
    vehicles: int
    departments: int
    assets: int
    officers: int
    cameras: int
    live_alerts: int


@router.get("/stats", response_model=ManageStats)
def manage_stats() -> ManageStats:
    with SessionLocal() as session:
        return ManageStats(
            roads=session.query(GovRoad).count(),
            vehicles=session.query(GovFleetVehicle).count(),
            departments=session.query(GovDepartment).count(),
            assets=session.query(GovAsset).count(),
            officers=session.query(GovUser).count(),
            cameras=session.query(GovCamera).count(),
            live_alerts=session.query(GovIncident).filter(GovIncident.status.in_(["open", "verifying", "responding"])).count(),
        )


# ---------------------------------------------------------------- fleet

class FleetVehicleOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    reg_no: str
    vehicle_type: str
    department_id: str
    driver_name: str
    lat: float
    lng: float
    heading: float
    speed_kph: float
    fuel_pct: float
    health_pct: float
    current_route: str
    status: str
    updated_at: datetime


@router.get("/fleet", response_model=list[FleetVehicleOut])
def list_fleet(vehicle_type: str | None = None) -> list[FleetVehicleOut]:
    with SessionLocal() as session:
        q = session.query(GovFleetVehicle).order_by(GovFleetVehicle.reg_no)
        if vehicle_type:
            q = q.filter(GovFleetVehicle.vehicle_type == vehicle_type)
        return [FleetVehicleOut.model_validate(v) for v in q.all()]


# ---------------------------------------------------------------- assets

class AssetOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    asset_code: str
    asset_type: str
    name: str
    road_id: str | None
    district_id: str
    lat: float
    lng: float
    condition: str
    last_inspection_at: datetime | None
    install_year: int
    maintenance_history: list
    status: str


@router.get("/assets", response_model=list[AssetOut])
def list_assets(asset_type: str | None = None, condition: str | None = None) -> list[AssetOut]:
    with SessionLocal() as session:
        q = session.query(GovAsset).order_by(GovAsset.asset_code)
        if asset_type:
            q = q.filter(GovAsset.asset_type == asset_type)
        if condition:
            q = q.filter(GovAsset.condition == condition)
        return [AssetOut.model_validate(a) for a in q.all()]


@router.post("/assets/{asset_id}/inspect", response_model=AssetOut)
def record_inspection(asset_id: str, user: GovUser = Depends(require_role("engineer", "operator", "officer"))) -> AssetOut:
    with SessionLocal() as session:
        asset = session.get(GovAsset, asset_id)
        if asset is None:
            raise HTTPException(status_code=404, detail="Asset not found.")
        asset.last_inspection_at = _now()
        asset.maintenance_history = [
            {"at": _now().date().isoformat(), "work": f"Inspection by {user.full_name}", "cost": 0},
            *asset.maintenance_history,
        ]
        session.commit()
        session.refresh(asset)
        return AssetOut.model_validate(asset)


# ---------------------------------------------------------------- departments

class DepartmentDashboard(BaseModel):
    id: str
    name: str
    code: str
    head_officer: str
    contact: str
    description: str
    officers: int
    open_work_orders: int
    completed_work_orders: int
    open_complaints: int
    fleet_vehicles: int
    completion_rate: float


@router.get("/departments", response_model=list[DepartmentDashboard])
def department_dashboards() -> list[DepartmentDashboard]:
    with SessionLocal() as session:
        out = []
        for d in session.query(GovDepartment).order_by(GovDepartment.name).all():
            total_wo = session.query(GovWorkOrder).filter(GovWorkOrder.department_id == d.id).count()
            done_wo = session.query(GovWorkOrder).filter(
                GovWorkOrder.department_id == d.id,
                GovWorkOrder.status.in_(["completed", "verified", "closed"]),
            ).count()
            out.append(
                DepartmentDashboard(
                    id=d.id,
                    name=d.name,
                    code=d.code,
                    head_officer=d.head_officer,
                    contact=d.contact,
                    description=d.description,
                    officers=session.query(GovUser).filter(GovUser.department_id == d.id).count(),
                    open_work_orders=total_wo - done_wo,
                    completed_work_orders=done_wo,
                    open_complaints=session.query(GovComplaint).filter(
                        GovComplaint.department_id == d.id,
                        GovComplaint.status.in_(["open", "assigned", "in_progress"]),
                    ).count(),
                    fleet_vehicles=session.query(GovFleetVehicle).filter(GovFleetVehicle.department_id == d.id).count(),
                    completion_rate=round(done_wo / total_wo * 100, 1) if total_wo else 0.0,
                )
            )
        return out


# ---------------------------------------------------------------- users

class UserOut(BaseModel):
    id: str
    username: str
    full_name: str
    role: str
    role_label: str
    designation: str
    department: str
    email: str
    status: str
    last_login_at: datetime | None


@router.get("/users", response_model=list[UserOut])
def list_users() -> list[UserOut]:
    with SessionLocal() as session:
        departments = {d.id: d.name for d in session.query(GovDepartment).all()}
        return [
            UserOut(
                id=u.id,
                username=u.username,
                full_name=u.full_name,
                role=u.role,
                role_label=ROLE_LABELS.get(u.role, u.role),
                designation=u.designation,
                department=departments.get(u.department_id or "", ""),
                email=u.email,
                status=u.status,
                last_login_at=u.last_login_at,
            )
            for u in session.query(GovUser).order_by(GovUser.role).all()
        ]


class AuditLogOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    username: str
    action: str
    resource: str
    detail: str
    ip: str
    created_at: datetime


@router.get("/audit-logs", response_model=list[AuditLogOut], dependencies=[Depends(require_role("admin"))])
def audit_logs(limit: int = 100) -> list[AuditLogOut]:
    with SessionLocal() as session:
        rows = session.query(GovAuditLog).order_by(GovAuditLog.created_at.desc()).limit(min(limit, 500)).all()
        return [AuditLogOut.model_validate(r) for r in rows]


# ---------------------------------------------------------------- city dashboard layers

class CityLayerData(BaseModel):
    road_health: list[dict]
    traffic: list[dict]
    infrastructure: list[dict]
    complaints: list[dict]
    emergencies: list[dict]
    cameras: list[dict]


@router.get("/city-layers", response_model=CityLayerData)
def city_layers() -> CityLayerData:
    """Marker/geometry data for the six live-city map layers."""
    with SessionLocal() as session:
        roads = session.query(GovRoad).all()
        road_names = {r.id: r.name for r in roads}
        district_names = {d.id: d.name for d in session.query(GovDistrict).all()}

        road_health = [
            {
                "id": r.id,
                "name": r.name,
                "polyline": r.polyline,
                "health": r.health_score,
                "risk_level": r.risk_level,
                "district": district_names.get(r.district_id, ""),
            }
            for r in roads
        ]

        # Latest snapshot per road for traffic coloring.
        from app.db.gov_models import GovTrafficSnapshot

        sub = (
            session.query(GovTrafficSnapshot.road_id, func.max(GovTrafficSnapshot.recorded_at).label("latest"))
            .group_by(GovTrafficSnapshot.road_id)
            .subquery()
        )
        latest_traffic = (
            session.query(GovTrafficSnapshot)
            .join(sub, (GovTrafficSnapshot.road_id == sub.c.road_id) & (GovTrafficSnapshot.recorded_at == sub.c.latest))
            .all()
        )
        traffic = [
            {
                "road_id": s.road_id,
                "road": road_names.get(s.road_id, ""),
                "density": s.density_pct,
                "speed": s.avg_speed_kph,
                "level": s.congestion_level,
            }
            for s in latest_traffic
        ]

        infrastructure = [
            {
                "id": a.id,
                "code": a.asset_code,
                "name": a.name,
                "type": a.asset_type,
                "lat": a.lat,
                "lng": a.lng,
                "condition": a.condition,
            }
            for a in session.query(GovAsset).filter(GovAsset.condition.in_(["poor", "critical"])).all()
        ]

        complaints = [
            {
                "id": c.id,
                "ref": c.ref_no,
                "title": c.title,
                "lat": c.lat,
                "lng": c.lng,
                "priority": c.priority,
                "status": c.status,
            }
            for c in session.query(GovComplaint)
            .filter(GovComplaint.status.in_(["open", "assigned", "in_progress"]), GovComplaint.lat.isnot(None))
            .all()
        ]

        emergencies = [
            {
                "id": e.id,
                "ref": e.ref_no,
                "type": e.emergency_type,
                "lat": e.lat,
                "lng": e.lng,
                "severity": e.severity,
                "status": e.status,
            }
            for e in session.query(GovEmergencyEvent)
            .filter(GovEmergencyEvent.status.in_(["detected", "dispatched", "responding"]))
            .all()
        ]

        cameras = [
            {
                "id": c.id,
                "code": c.code,
                "name": c.name,
                "lat": c.lat,
                "lng": c.lng,
                "status": c.status,
                "source_type": c.source_type,
            }
            for c in session.query(GovCamera).all()
        ]

        return CityLayerData(
            road_health=road_health,
            traffic=traffic,
            infrastructure=infrastructure,
            complaints=complaints,
            emergencies=emergencies,
            cameras=cameras,
        )


# ---------------------------------------------------------------- manage analytics

class ManageAnalytics(BaseModel):
    fleet_by_type: list[dict]
    fleet_health: list[dict]
    asset_condition: list[dict]
    camera_coverage: list[dict]
    dept_completion: list[dict]


@router.get("/analytics", response_model=ManageAnalytics)
def manage_analytics() -> ManageAnalytics:
    with SessionLocal() as session:
        fleet_by_type = [
            {"type": t, "count": n}
            for t, n in session.query(GovFleetVehicle.vehicle_type, func.count()).group_by(GovFleetVehicle.vehicle_type).all()
        ]
        fleet_health = [
            {"reg_no": v.reg_no, "health": v.health_pct, "fuel": v.fuel_pct}
            for v in session.query(GovFleetVehicle).order_by(GovFleetVehicle.health_pct).limit(10).all()
        ]
        asset_condition = [
            {"condition": c, "count": n}
            for c, n in session.query(GovAsset.condition, func.count()).group_by(GovAsset.condition).all()
        ]
        district_names = {d.id: d.name for d in session.query(GovDistrict).all()}
        camera_coverage = [
            {"district": district_names.get(d, d), "cameras": n}
            for d, n in session.query(GovCamera.district_id, func.count()).group_by(GovCamera.district_id).all()
        ]
        dept_completion = []
        for d in session.query(GovDepartment).all():
            total = session.query(GovWorkOrder).filter(GovWorkOrder.department_id == d.id).count()
            done = session.query(GovWorkOrder).filter(
                GovWorkOrder.department_id == d.id,
                GovWorkOrder.status.in_(["completed", "verified", "closed"]),
            ).count()
            dept_completion.append({"department": d.code, "total": total, "completed": done})
        return ManageAnalytics(
            fleet_by_type=fleet_by_type,
            fleet_health=fleet_health,
            asset_condition=asset_condition,
            camera_coverage=camera_coverage,
            dept_completion=dept_completion,
        )
