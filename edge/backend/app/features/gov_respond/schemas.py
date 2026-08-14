"""Pydantic schemas for the GRSIP respond module."""

from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict


class _Orm(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class NotificationOut(_Orm):
    id: str
    category: str
    title: str
    body: str
    severity: str
    channel: str
    read: bool
    link: str
    created_at: datetime


class ComplaintOut(_Orm):
    id: str
    ref_no: str
    title: str
    description: str
    category: str
    source: str
    priority: str
    road_id: str | None
    district_id: str
    department_id: str | None
    lat: float | None
    lng: float | None
    citizen_name: str
    assigned_to: str
    status: str
    created_at: datetime
    resolved_at: datetime | None


class ComplaintCreate(BaseModel):
    title: str
    description: str = ""
    category: str
    source: str = "officer"  # citizen/officer (ai comes from detections)
    priority: str = "medium"
    road_id: str | None = None
    district_id: str
    lat: float | None = None
    lng: float | None = None
    citizen_name: str = ""


class ComplaintUpdate(BaseModel):
    status: str | None = None
    assigned_to: str | None = None
    priority: str | None = None


class WorkOrderOut(_Orm):
    id: str
    ref_no: str
    title: str
    issue_id: str | None
    complaint_id: str | None
    road_id: str | None
    district_id: str
    department_id: str
    priority: str
    assigned_engineer: str
    estimated_cost: float
    deadline: datetime | None
    status: str
    created_at: datetime
    completed_at: datetime | None


class WorkOrderUpdate(BaseModel):
    status: str | None = None
    assigned_engineer: str | None = None
    priority: str | None = None


class IncidentOut(_Orm):
    id: str
    ref_no: str
    incident_type: str
    title: str
    description: str
    severity: str
    road_id: str | None
    district_id: str
    lat: float | None
    lng: float | None
    source: str
    status: str
    timeline: list
    occurred_at: datetime
    resolved_at: datetime | None


class EmergencyOut(_Orm):
    id: str
    ref_no: str
    emergency_type: str
    severity: str
    road_id: str | None
    district_id: str
    lat: float
    lng: float
    description: str
    source: str
    nearest_hospital: str
    nearest_police: str
    eta_minutes: float
    dispatch_log: list
    status: str
    occurred_at: datetime
    resolved_at: datetime | None


class EmergencyReport(BaseModel):
    """Manually reported / uploaded-evidence emergency."""

    emergency_type: str = "accident"
    severity: str = "high"
    description: str = ""
    lat: float
    lng: float
    road_id: str | None = None
