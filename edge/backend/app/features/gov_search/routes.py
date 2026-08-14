"""GRSIP global search routes.

Searches roads, complaints, incidents, assets, fleet vehicles, departments and
officers in one call, returning grouped results with deep links for the UI.
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel

from app.db.database import SessionLocal
from app.db.gov_models import (
    GovAsset,
    GovComplaint,
    GovDepartment,
    GovFleetVehicle,
    GovIncident,
    GovRoad,
    GovUser,
)
from app.features.gov_auth.service import get_current_user

router = APIRouter(prefix="/gov/search", tags=["gov-search"], dependencies=[Depends(get_current_user)])


class SearchHit(BaseModel):
    entity: str
    id: str
    title: str
    subtitle: str
    severity: str | None = None
    link: str


class SearchResponse(BaseModel):
    query: str
    total: int
    results: list[SearchHit]


LIMIT_PER_ENTITY = 5


@router.get("", response_model=SearchResponse)
def global_search(q: str = Query(min_length=2, max_length=80)) -> SearchResponse:
    like = f"%{q.strip()}%"
    hits: list[SearchHit] = []

    with SessionLocal() as session:
        roads = (
            session.query(GovRoad)
            .filter(GovRoad.name.ilike(like) | GovRoad.code.ilike(like))
            .limit(LIMIT_PER_ENTITY)
            .all()
        )
        hits += [
            SearchHit(
                entity="road",
                id=r.id,
                title=r.name,
                subtitle=f"{r.road_type.replace('_', ' ').title()} · {r.length_km} km · safety {r.safety_score}",
                severity=r.risk_level,
                link="/monitor/road",
            )
            for r in roads
        ]

        complaints = (
            session.query(GovComplaint)
            .filter(GovComplaint.title.ilike(like) | GovComplaint.ref_no.ilike(like) | GovComplaint.category.ilike(like))
            .order_by(GovComplaint.created_at.desc())
            .limit(LIMIT_PER_ENTITY)
            .all()
        )
        hits += [
            SearchHit(
                entity="complaint",
                id=c.id,
                title=f"{c.ref_no} — {c.title}",
                subtitle=f"{c.status.replace('_', ' ').title()} · {c.source} source",
                severity=c.priority,
                link="/respond/complaints",
            )
            for c in complaints
        ]

        incidents = (
            session.query(GovIncident)
            .filter(GovIncident.title.ilike(like) | GovIncident.ref_no.ilike(like) | GovIncident.incident_type.ilike(like))
            .order_by(GovIncident.occurred_at.desc())
            .limit(LIMIT_PER_ENTITY)
            .all()
        )
        hits += [
            SearchHit(
                entity="incident",
                id=i.id,
                title=f"{i.ref_no} — {i.title}",
                subtitle=f"{i.incident_type.title()} · {i.status.title()}",
                severity=i.severity,
                link="/respond/incidents",
            )
            for i in incidents
        ]

        assets = (
            session.query(GovAsset)
            .filter(GovAsset.name.ilike(like) | GovAsset.asset_code.ilike(like) | GovAsset.asset_type.ilike(like))
            .limit(LIMIT_PER_ENTITY)
            .all()
        )
        hits += [
            SearchHit(
                entity="asset",
                id=a.id,
                title=f"{a.asset_code} — {a.name}",
                subtitle=f"{a.asset_type.replace('_', ' ').title()} · condition {a.condition}",
                severity={"good": "low", "fair": "low", "poor": "medium", "critical": "critical"}.get(a.condition),
                link="/manage/assets",
            )
            for a in assets
        ]

        vehicles = (
            session.query(GovFleetVehicle)
            .filter(GovFleetVehicle.reg_no.ilike(like) | GovFleetVehicle.vehicle_type.ilike(like) | GovFleetVehicle.driver_name.ilike(like))
            .limit(LIMIT_PER_ENTITY)
            .all()
        )
        hits += [
            SearchHit(
                entity="vehicle",
                id=v.id,
                title=f"{v.reg_no} ({v.vehicle_type.title()})",
                subtitle=f"{v.status.replace('_', ' ').title()} · {v.driver_name}",
                link="/manage/fleet",
            )
            for v in vehicles
        ]

        departments = (
            session.query(GovDepartment)
            .filter(GovDepartment.name.ilike(like) | GovDepartment.code.ilike(like))
            .limit(LIMIT_PER_ENTITY)
            .all()
        )
        hits += [
            SearchHit(
                entity="department",
                id=d.id,
                title=d.name,
                subtitle=d.head_officer,
                link="/manage/departments",
            )
            for d in departments
        ]

        officers = (
            session.query(GovUser)
            .filter(GovUser.full_name.ilike(like) | GovUser.username.ilike(like) | GovUser.designation.ilike(like))
            .limit(LIMIT_PER_ENTITY)
            .all()
        )
        hits += [
            SearchHit(
                entity="officer",
                id=u.id,
                title=u.full_name,
                subtitle=u.designation,
                link="/manage/users",
            )
            for u in officers
        ]

    return SearchResponse(query=q, total=len(hits), results=hits)
