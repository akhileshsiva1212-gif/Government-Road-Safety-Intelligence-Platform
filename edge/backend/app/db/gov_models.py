"""GRSIP ORM models — Government Road Safety Intelligence Platform entities.

Kept in a separate module from the original NexaSecure models (`models.py`) so the
existing edge-product schema stays untouched. All tables share the same SQLAlchemy
`Base`/SQLite database and follow the platform convention:

    UUID primary key · created_at · updated_at · status

All tables are prefixed `gov_` to keep the namespace clearly separated.
"""

from __future__ import annotations

import uuid
from datetime import datetime, timezone

from sqlalchemy import JSON, Boolean, DateTime, Float, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.db.database import Base


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _uuid() -> str:
    return uuid.uuid4().hex


class _GovBase:
    """Shared platform columns: UUID pk + audit timestamps + status."""

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=_uuid)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, index=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, onupdate=_now)
    status: Mapped[str] = mapped_column(String(32), default="active", index=True)


class GovUser(_GovBase, Base):
    """Platform officer/user account (JWT + role-based access)."""

    __tablename__ = "gov_users"

    username: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(128))
    full_name: Mapped[str] = mapped_column(String(128))
    role: Mapped[str] = mapped_column(String(32), index=True)  # admin/officer/engineer/operator/viewer
    department_id: Mapped[str | None] = mapped_column(String(32), nullable=True, index=True)
    designation: Mapped[str] = mapped_column(String(128), default="")
    email: Mapped[str] = mapped_column(String(128), default="")
    last_login_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class GovDepartment(_GovBase, Base):
    """Government department participating in the platform."""

    __tablename__ = "gov_departments"

    name: Mapped[str] = mapped_column(String(128), unique=True)
    code: Mapped[str] = mapped_column(String(16), unique=True)
    head_officer: Mapped[str] = mapped_column(String(128), default="")
    contact: Mapped[str] = mapped_column(String(64), default="")
    description: Mapped[str] = mapped_column(String(256), default="")


class GovDistrict(_GovBase, Base):
    """City zone/district used for aggregation and risk scoring."""

    __tablename__ = "gov_districts"

    name: Mapped[str] = mapped_column(String(128), unique=True)
    code: Mapped[str] = mapped_column(String(16), unique=True)
    population: Mapped[int] = mapped_column(Integer, default=0)
    area_sq_km: Mapped[float] = mapped_column(Float, default=0.0)
    lat: Mapped[float] = mapped_column(Float)
    lng: Mapped[float] = mapped_column(Float)


class GovRoad(_GovBase, Base):
    """A monitored road segment with its geometry and rolling scores."""

    __tablename__ = "gov_roads"

    name: Mapped[str] = mapped_column(String(128), index=True)
    code: Mapped[str] = mapped_column(String(24), unique=True)
    district_id: Mapped[str] = mapped_column(String(32), index=True)
    road_type: Mapped[str] = mapped_column(String(32))  # highway/arterial/sub_arterial/local
    length_km: Mapped[float] = mapped_column(Float)
    lanes: Mapped[int] = mapped_column(Integer, default=2)
    # Polyline as [[lat, lng], ...] — used for the map and the fleet simulator.
    polyline: Mapped[list] = mapped_column(JSON, default=list)
    health_score: Mapped[float] = mapped_column(Float, default=80.0)      # 0-100 higher is better
    traffic_score: Mapped[float] = mapped_column(Float, default=70.0)     # 0-100 higher is better
    infra_score: Mapped[float] = mapped_column(Float, default=75.0)       # 0-100 higher is better
    safety_score: Mapped[float] = mapped_column(Float, default=75.0)      # 0-100 higher is better
    risk_level: Mapped[str] = mapped_column(String(16), default="low", index=True)  # low/medium/high/critical
    avg_daily_traffic: Mapped[int] = mapped_column(Integer, default=0)
    accident_count_year: Mapped[int] = mapped_column(Integer, default=0)


class GovCamera(_GovBase, Base):
    """CCTV/monitoring camera registered to the platform."""

    __tablename__ = "gov_cameras"

    name: Mapped[str] = mapped_column(String(128))
    code: Mapped[str] = mapped_column(String(24), unique=True)
    road_id: Mapped[str | None] = mapped_column(String(32), nullable=True, index=True)
    district_id: Mapped[str] = mapped_column(String(32), index=True)
    source_type: Mapped[str] = mapped_column(String(32))  # gov_cctv/highway/traffic/municipality/smart_city
    lat: Mapped[float] = mapped_column(Float)
    lng: Mapped[float] = mapped_column(Float)
    # status: online/offline/maintenance
    resolution: Mapped[str] = mapped_column(String(16), default="1080p")
    last_heartbeat_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class GovFacility(_GovBase, Base):
    """Emergency facility: hospital, police station or fire station."""

    __tablename__ = "gov_facilities"

    name: Mapped[str] = mapped_column(String(128))
    facility_type: Mapped[str] = mapped_column(String(24), index=True)  # hospital/police/fire
    district_id: Mapped[str] = mapped_column(String(32), index=True)
    lat: Mapped[float] = mapped_column(Float)
    lng: Mapped[float] = mapped_column(Float)
    contact: Mapped[str] = mapped_column(String(64), default="")
    capacity: Mapped[str] = mapped_column(String(64), default="")


class GovRoadIssue(_GovBase, Base):
    """A detected road/infrastructure issue (pothole, crack, broken signal, ...)."""

    __tablename__ = "gov_road_issues"

    issue_type: Mapped[str] = mapped_column(String(48), index=True)
    category: Mapped[str] = mapped_column(String(24), index=True)  # road/infrastructure/environment
    road_id: Mapped[str] = mapped_column(String(32), index=True)
    district_id: Mapped[str] = mapped_column(String(32), index=True)
    lat: Mapped[float] = mapped_column(Float)
    lng: Mapped[float] = mapped_column(Float)
    severity: Mapped[str] = mapped_column(String(16), index=True)  # low/medium/high/critical
    confidence: Mapped[float] = mapped_column(Float, default=0.9)
    source: Mapped[str] = mapped_column(String(32), default="ai_detection")  # ai_detection/citizen/officer/inspection
    description: Mapped[str] = mapped_column(String(512), default="")
    recommendation: Mapped[str] = mapped_column(String(512), default="")
    suggested_action: Mapped[str] = mapped_column(String(512), default="")
    # status: open/verified/in_repair/resolved
    detected_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, index=True)


class GovTrafficSnapshot(_GovBase, Base):
    """Point-in-time traffic reading for a road (time-series for trends)."""

    __tablename__ = "gov_traffic_snapshots"

    road_id: Mapped[str] = mapped_column(String(32), index=True)
    recorded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, index=True)
    vehicle_count: Mapped[int] = mapped_column(Integer)
    density_pct: Mapped[float] = mapped_column(Float)        # 0-100
    avg_speed_kph: Mapped[float] = mapped_column(Float)
    congestion_level: Mapped[str] = mapped_column(String(16))  # free/moderate/heavy/severe
    violations: Mapped[int] = mapped_column(Integer, default=0)


class GovComplaint(_GovBase, Base):
    """Complaint raised by AI, a citizen or an officer."""

    __tablename__ = "gov_complaints"

    ref_no: Mapped[str] = mapped_column(String(24), unique=True)
    title: Mapped[str] = mapped_column(String(256))
    description: Mapped[str] = mapped_column(Text, default="")
    category: Mapped[str] = mapped_column(String(48), index=True)
    source: Mapped[str] = mapped_column(String(24), index=True)  # ai/citizen/officer
    priority: Mapped[str] = mapped_column(String(16), index=True)  # low/medium/high/critical
    road_id: Mapped[str | None] = mapped_column(String(32), nullable=True, index=True)
    district_id: Mapped[str] = mapped_column(String(32), index=True)
    department_id: Mapped[str | None] = mapped_column(String(32), nullable=True, index=True)
    lat: Mapped[float | None] = mapped_column(Float, nullable=True)
    lng: Mapped[float | None] = mapped_column(Float, nullable=True)
    citizen_name: Mapped[str] = mapped_column(String(128), default="")
    assigned_to: Mapped[str] = mapped_column(String(128), default="")
    # status: open/assigned/in_progress/resolved/closed
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class GovIncident(_GovBase, Base):
    """Unified incident record across accident/traffic/infrastructure/weather/emergency/complaint."""

    __tablename__ = "gov_incidents"

    ref_no: Mapped[str] = mapped_column(String(24), unique=True)
    incident_type: Mapped[str] = mapped_column(String(32), index=True)
    title: Mapped[str] = mapped_column(String(256))
    description: Mapped[str] = mapped_column(Text, default="")
    severity: Mapped[str] = mapped_column(String(16), index=True)
    road_id: Mapped[str | None] = mapped_column(String(32), nullable=True, index=True)
    district_id: Mapped[str] = mapped_column(String(32), index=True)
    lat: Mapped[float | None] = mapped_column(Float, nullable=True)
    lng: Mapped[float | None] = mapped_column(Float, nullable=True)
    source: Mapped[str] = mapped_column(String(48), default="platform")
    # status: open/verifying/responding/resolved/closed
    timeline: Mapped[list] = mapped_column(JSON, default=list)  # [{at, label, detail}]
    occurred_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, index=True)
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class GovWorkOrder(_GovBase, Base):
    """Repair/maintenance work order derived from a verified issue or complaint."""

    __tablename__ = "gov_work_orders"

    ref_no: Mapped[str] = mapped_column(String(24), unique=True)
    title: Mapped[str] = mapped_column(String(256))
    issue_id: Mapped[str | None] = mapped_column(String(32), nullable=True, index=True)
    complaint_id: Mapped[str | None] = mapped_column(String(32), nullable=True, index=True)
    road_id: Mapped[str | None] = mapped_column(String(32), nullable=True, index=True)
    district_id: Mapped[str] = mapped_column(String(32), index=True)
    department_id: Mapped[str] = mapped_column(String(32), index=True)
    priority: Mapped[str] = mapped_column(String(16), index=True)
    assigned_engineer: Mapped[str] = mapped_column(String(128), default="")
    estimated_cost: Mapped[float] = mapped_column(Float, default=0.0)  # INR
    deadline: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    # status: created/assigned/in_progress/completed/verified/closed
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class GovFleetVehicle(_GovBase, Base):
    """Government fleet vehicle with simulated live GPS state."""

    __tablename__ = "gov_fleet_vehicles"

    reg_no: Mapped[str] = mapped_column(String(24), unique=True)
    vehicle_type: Mapped[str] = mapped_column(String(32), index=True)  # ambulance/police/bus/inspection
    department_id: Mapped[str] = mapped_column(String(32), index=True)
    driver_name: Mapped[str] = mapped_column(String(128), default="")
    lat: Mapped[float] = mapped_column(Float)
    lng: Mapped[float] = mapped_column(Float)
    heading: Mapped[float] = mapped_column(Float, default=0.0)
    speed_kph: Mapped[float] = mapped_column(Float, default=0.0)
    fuel_pct: Mapped[float] = mapped_column(Float, default=100.0)
    health_pct: Mapped[float] = mapped_column(Float, default=100.0)
    current_route: Mapped[str] = mapped_column(String(128), default="")
    # Simulator state: index of the road + progress along its polyline.
    route_road_id: Mapped[str | None] = mapped_column(String(32), nullable=True)
    route_progress: Mapped[float] = mapped_column(Float, default=0.0)  # 0..1
    route_direction: Mapped[int] = mapped_column(Integer, default=1)   # 1 forward / -1 back
    # status: on_duty/idle/maintenance/responding


class GovAsset(_GovBase, Base):
    """Road infrastructure asset (signal, street light, CCTV, bridge, rail, sign)."""

    __tablename__ = "gov_assets"

    asset_code: Mapped[str] = mapped_column(String(24), unique=True)
    asset_type: Mapped[str] = mapped_column(String(32), index=True)
    name: Mapped[str] = mapped_column(String(128))
    road_id: Mapped[str | None] = mapped_column(String(32), nullable=True, index=True)
    district_id: Mapped[str] = mapped_column(String(32), index=True)
    lat: Mapped[float] = mapped_column(Float)
    lng: Mapped[float] = mapped_column(Float)
    condition: Mapped[str] = mapped_column(String(16), index=True)  # good/fair/poor/critical
    last_inspection_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    install_year: Mapped[int] = mapped_column(Integer, default=2018)
    maintenance_history: Mapped[list] = mapped_column(JSON, default=list)  # [{at, work, cost}]
    # status: operational/needs_repair/under_maintenance/decommissioned


class GovEmergencyEvent(_GovBase, Base):
    """Emergency case (accident, fire, collision, ...) with response tracking."""

    __tablename__ = "gov_emergencies"

    ref_no: Mapped[str] = mapped_column(String(24), unique=True)
    emergency_type: Mapped[str] = mapped_column(String(32), index=True)
    severity: Mapped[str] = mapped_column(String(16), index=True)  # low/medium/high/critical
    road_id: Mapped[str | None] = mapped_column(String(32), nullable=True, index=True)
    district_id: Mapped[str] = mapped_column(String(32), index=True)
    lat: Mapped[float] = mapped_column(Float)
    lng: Mapped[float] = mapped_column(Float)
    description: Mapped[str] = mapped_column(String(512), default="")
    source: Mapped[str] = mapped_column(String(48), default="ai_detection")  # ai_detection/prevent_module/manual/upload
    nearest_hospital: Mapped[str] = mapped_column(String(128), default="")
    nearest_police: Mapped[str] = mapped_column(String(128), default="")
    eta_minutes: Mapped[float] = mapped_column(Float, default=0.0)
    dispatch_log: Mapped[list] = mapped_column(JSON, default=list)  # [{at, unit, action}]
    # status: detected/dispatched/responding/resolved
    occurred_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, index=True)
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class GovRecommendation(_GovBase, Base):
    """AI-generated recommendation for government action, always with reasoning."""

    __tablename__ = "gov_recommendations"

    rec_type: Mapped[str] = mapped_column(String(48), index=True)
    title: Mapped[str] = mapped_column(String(256))
    reasoning: Mapped[str] = mapped_column(Text, default="")
    road_id: Mapped[str | None] = mapped_column(String(32), nullable=True, index=True)
    district_id: Mapped[str | None] = mapped_column(String(32), nullable=True, index=True)
    priority: Mapped[str] = mapped_column(String(16), index=True)
    confidence: Mapped[float] = mapped_column(Float, default=0.85)
    estimated_cost: Mapped[float] = mapped_column(Float, default=0.0)  # INR
    estimated_impact: Mapped[str] = mapped_column(String(256), default="")
    category: Mapped[str] = mapped_column(String(32), default="infrastructure")  # infrastructure/policy/enforcement/budget
    # status: proposed/approved/in_progress/implemented/declined


class GovRiskScore(_GovBase, Base):
    """Computed risk score snapshot for an entity (road/district/city)."""

    __tablename__ = "gov_risk_scores"

    entity_type: Mapped[str] = mapped_column(String(24), index=True)  # road/district/city
    entity_id: Mapped[str] = mapped_column(String(32), index=True)
    score: Mapped[float] = mapped_column(Float)  # 0-100 higher is riskier
    level: Mapped[str] = mapped_column(String(16), index=True)  # low/medium/high/critical
    reason: Mapped[str] = mapped_column(String(512), default="")
    confidence: Mapped[float] = mapped_column(Float, default=0.85)
    recommendation: Mapped[str] = mapped_column(String(512), default="")
    computed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, index=True)


class GovWeatherRecord(_GovBase, Base):
    """Weather observation (from Open-Meteo) affecting road conditions."""

    __tablename__ = "gov_weather_records"

    recorded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, index=True)
    temperature_c: Mapped[float] = mapped_column(Float)
    humidity_pct: Mapped[float] = mapped_column(Float)
    precipitation_mm: Mapped[float] = mapped_column(Float, default=0.0)
    wind_kph: Mapped[float] = mapped_column(Float, default=0.0)
    visibility_km: Mapped[float] = mapped_column(Float, default=10.0)
    condition: Mapped[str] = mapped_column(String(32), default="clear")  # clear/cloudy/rain/heavy_rain/fog/storm
    weather_risk: Mapped[str] = mapped_column(String(16), default="low")
    source: Mapped[str] = mapped_column(String(32), default="open_meteo")


class GovNotification(_GovBase, Base):
    """Central platform notification routed to departments/roles."""

    __tablename__ = "gov_notifications"

    category: Mapped[str] = mapped_column(String(24), index=True)  # emergency/complaint/repair/traffic/weather/system
    title: Mapped[str] = mapped_column(String(256))
    body: Mapped[str] = mapped_column(String(512), default="")
    severity: Mapped[str] = mapped_column(String(16), default="info", index=True)
    recipient_department_id: Mapped[str | None] = mapped_column(String(32), nullable=True, index=True)
    channel: Mapped[str] = mapped_column(String(24), default="dashboard")  # dashboard/sms/email/push
    read: Mapped[bool] = mapped_column(Boolean, default=False, index=True)
    link: Mapped[str] = mapped_column(String(128), default="")


class GovAuditLog(_GovBase, Base):
    """Security audit trail of user actions on the platform."""

    __tablename__ = "gov_audit_logs"

    user_id: Mapped[str | None] = mapped_column(String(32), nullable=True, index=True)
    username: Mapped[str] = mapped_column(String(64), default="")
    action: Mapped[str] = mapped_column(String(64), index=True)
    resource: Mapped[str] = mapped_column(String(128), default="")
    detail: Mapped[str] = mapped_column(String(512), default="")
    ip: Mapped[str] = mapped_column(String(48), default="")
