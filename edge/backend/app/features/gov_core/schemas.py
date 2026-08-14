"""Pydantic schemas for the GRSIP core registry."""

from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict


class _Orm(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class DistrictOut(_Orm):
    id: str
    name: str
    code: str
    population: int
    area_sq_km: float
    lat: float
    lng: float
    status: str


class RoadOut(_Orm):
    id: str
    name: str
    code: str
    district_id: str
    road_type: str
    length_km: float
    lanes: int
    polyline: list
    health_score: float
    traffic_score: float
    infra_score: float
    safety_score: float
    risk_level: str
    avg_daily_traffic: int
    accident_count_year: int
    status: str


class CameraOut(_Orm):
    id: str
    name: str
    code: str
    road_id: str | None
    district_id: str
    source_type: str
    lat: float
    lng: float
    resolution: str
    status: str
    last_heartbeat_at: datetime | None


class DepartmentOut(_Orm):
    id: str
    name: str
    code: str
    head_officer: str
    contact: str
    description: str
    status: str


class FacilityOut(_Orm):
    id: str
    name: str
    facility_type: str
    district_id: str
    lat: float
    lng: float
    contact: str
    capacity: str
    status: str
