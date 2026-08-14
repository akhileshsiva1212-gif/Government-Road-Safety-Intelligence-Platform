"""Pydantic schemas for the GRSIP monitor module."""

from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class _Orm(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class RoadIssueOut(_Orm):
    id: str
    issue_type: str
    category: str
    road_id: str
    district_id: str
    lat: float
    lng: float
    severity: str
    confidence: float
    source: str
    description: str
    recommendation: str
    suggested_action: str
    status: str
    detected_at: datetime


class RoadIssueCreate(BaseModel):
    issue_type: str
    category: str = "road"
    road_id: str
    severity: str
    confidence: float = Field(ge=0, le=1)
    lat: float | None = None
    lng: float | None = None
    description: str = ""
    source: str = "ai_detection"


class TrafficSnapshotOut(_Orm):
    id: str
    road_id: str
    recorded_at: datetime
    vehicle_count: int
    density_pct: float
    avg_speed_kph: float
    congestion_level: str
    violations: int


class MonitorStats(BaseModel):
    roads_monitored: int
    cameras_connected: int
    cameras_total: int
    active_alerts: int
    high_risk_roads: int
    avg_traffic_density: float
    weather_alerts: int
    live_incidents: int


class AnalyzeFrameRequest(BaseModel):
    """Prototype analysis request: a frame/image hash + monitoring context.

    The browser computes a SHA-256 of the image bytes; the backend derives a
    deterministic, plausible detection result from it. Swapping in a real model
    only requires replacing the service implementation behind this endpoint.
    """

    image_hash: str = Field(min_length=8, max_length=64)
    context: str = "road"  # road/infrastructure/emergency/environment
    road_id: str | None = None
    filename: str = ""


class FrameDetection(BaseModel):
    label: str
    severity: str
    confidence: float
    bbox: list[float]  # [x, y, w, h] as fractions of the frame
    recommendation: str
    suggested_action: str


class AnalyzeFrameResponse(BaseModel):
    image_hash: str
    context: str
    road_id: str | None
    road_name: str | None
    district: str | None
    lat: float | None
    lng: float | None
    analyzed_at: datetime
    detections: list[FrameDetection]
    overall_severity: str
    risk_summary: str
    saved_issue_ids: list[str]
