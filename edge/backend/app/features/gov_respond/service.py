"""GRSIP respond services — shared helpers for emergencies and notifications."""

from __future__ import annotations

import math
from datetime import datetime, timezone

from sqlalchemy.orm import Session

from app.db.gov_models import GovEmergencyEvent, GovFacility, GovNotification, GovRoad


def _now() -> datetime:
    return datetime.now(timezone.utc)


def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Great-circle distance in km."""
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


def nearest_facility(session: Session, lat: float, lng: float, facility_type: str) -> tuple[GovFacility | None, float]:
    """Closest facility of the given type and its distance in km."""
    facilities = session.query(GovFacility).filter(GovFacility.facility_type == facility_type).all()
    if not facilities:
        return None, 0.0
    best = min(facilities, key=lambda f: haversine_km(lat, lng, f.lat, f.lng))
    return best, haversine_km(lat, lng, best.lat, best.lng)


def notify(
    session: Session,
    *,
    category: str,
    title: str,
    body: str,
    severity: str = "info",
    link: str = "",
    department_id: str | None = None,
    channel: str = "dashboard",
) -> GovNotification:
    """Create a platform notification (committed by the caller)."""
    n = GovNotification(
        category=category,
        title=title,
        body=body,
        severity=severity,
        recipient_department_id=department_id,
        channel=channel,
        link=link,
    )
    session.add(n)
    return n


def create_emergency(
    session: Session,
    *,
    emergency_type: str,
    severity: str,
    lat: float,
    lng: float,
    description: str,
    source: str,
    road_id: str | None = None,
) -> GovEmergencyEvent:
    """Register an emergency: resolve road/district, nearest units, ETA, dispatch log."""
    road = session.get(GovRoad, road_id) if road_id else None
    if road is None:
        # Snap to the closest monitored road so district/name resolve sensibly.
        roads = [r for r in session.query(GovRoad).all() if r.polyline]
        if roads:
            road = min(
                roads,
                key=lambda r: min(haversine_km(lat, lng, p[0], p[1]) for p in r.polyline),
            )

    hospital, h_km = nearest_facility(session, lat, lng, "hospital")
    police, _p_km = nearest_facility(session, lat, lng, "police")
    # City-traffic ETA estimate: ~28 km/h average response speed + 2 min mobilization.
    eta = round(2 + (h_km / 28) * 60, 1)

    count = session.query(GovEmergencyEvent).count()
    now = _now()
    emergency = GovEmergencyEvent(
        ref_no=f"EMG-2026-{count + 401:04d}",
        emergency_type=emergency_type,
        severity=severity,
        road_id=road.id if road else None,
        district_id=road.district_id if road else "",
        lat=lat,
        lng=lng,
        description=description,
        source=source,
        nearest_hospital=hospital.name if hospital else "",
        nearest_police=police.name if police else "",
        eta_minutes=eta,
        dispatch_log=[
            {"at": now.isoformat(), "unit": "Control Room", "action": "Emergency registered and triaged"},
            {"at": now.isoformat(), "unit": "108 EMS", "action": f"Nearest ambulance dispatched — ETA {eta} min"},
            {"at": now.isoformat(), "unit": police.name if police else "Police", "action": "Patrol unit alerted"},
        ],
        status="dispatched",
        occurred_at=now,
    )
    session.add(emergency)
    notify(
        session,
        category="emergency",
        title=f"{severity.capitalize()} emergency: {emergency_type.replace('_', ' ')}",
        body=f"{description or 'Emergency reported'} — nearest hospital {emergency.nearest_hospital}, ETA {eta} min.",
        severity="critical" if severity in ("high", "critical") else "warning",
        link="/respond/emergency",
    )
    return emergency
