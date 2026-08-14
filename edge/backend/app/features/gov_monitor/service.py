"""GRSIP monitor services — prototype frame analysis + live data ticker.

Prototype analysis: derives deterministic, plausible detections from an image
hash (same image ⇒ same result) using the same result contract a real model
would produce. A production pothole/infrastructure model slots in behind
`analyze_frame` without touching routes or the frontend.

Live ticker: a background task that gently fluctuates traffic and occasionally
raises new issues/incidents so the command center feels alive during demos.
"""

from __future__ import annotations

import asyncio
import random
from datetime import datetime, timezone

from app.core.logging import get_logger
from app.db.database import SessionLocal
from app.db.gov_models import (
    GovDistrict,
    GovIncident,
    GovRoad,
    GovRoadIssue,
    GovTrafficSnapshot,
)
from app.features.gov_seed.data import ISSUE_RECOMMENDATIONS
from app.features.gov_monitor.schemas import (
    AnalyzeFrameRequest,
    AnalyzeFrameResponse,
    FrameDetection,
)

logger = get_logger("gov.monitor")

# Detection classes per monitoring context (the prototype model's label space).
CONTEXT_LABELS: dict[str, list[str]] = {
    "road": [
        "pothole", "road_crack", "waterlogging", "road_obstacle", "fallen_tree",
        "road_debris", "faded_lane_marking", "construction_zone", "broken_road_surface", "road_blockage",
    ],
    "infrastructure": [
        "broken_traffic_light", "damaged_road_sign", "street_light_failure",
        "guard_rail_damage", "divider_damage", "signal_pole_damage",
    ],
    "emergency": ["accident", "vehicle_collision", "road_block", "fire", "emergency_vehicle"],
    "environment": ["rain", "fog", "flooding", "smoke", "dust", "low_visibility"],
}

SEVERITY_ORDER = ["low", "medium", "high", "critical"]

EMERGENCY_GUIDANCE: dict[str, tuple[str, str]] = {
    "accident": ("Dispatch ambulance and traffic police to the scene immediately.",
                 "Activate 108 dispatch; divert traffic and secure the accident zone."),
    "vehicle_collision": ("Assess casualties and clear collided vehicles from the carriageway.",
                          "Dispatch tow units and patrol; open an incident record for investigation."),
    "road_block": ("Establish diversion and clear the blockage.",
                   "Activate the corridor diversion plan and notify commuters."),
    "fire": ("Dispatch fire & rescue; establish a safety perimeter.",
             "Alert the nearest fire station; suspend traffic on the affected stretch."),
    "emergency_vehicle": ("Clear the emergency corridor for the responding unit.",
                          "Trigger green-corridor signal priority along the route."),
}

ENVIRONMENT_GUIDANCE: dict[str, tuple[str, str]] = {
    "rain": ("Activate wet-weather protocols; monitor drainage points.",
             "Issue advisory speed limits; position pumps at known waterlogging spots."),
    "fog": ("Reduce speed limits and activate fog lighting.",
            "Publish low-visibility advisory; increase patrol on highways."),
    "flooding": ("Close flooded stretches; deploy pumps and diversions.",
                 "Activate flood response; coordinate GCC storm-water and police units."),
    "smoke": ("Investigate smoke source; assess visibility impact.",
              "Alert fire services; issue commuter advisory for the corridor."),
    "dust": ("Water-spray dust suppression on the affected stretch.",
             "Notify construction contractors; enforce dust-control norms."),
    "low_visibility": ("Activate street lighting and reflective warnings.",
                       "Issue advisory; verify lighting assets along the corridor."),
}


def _rng_for(image_hash: str, context: str) -> random.Random:
    return random.Random(f"{image_hash}:{context}")


def analyze_frame(req: AnalyzeFrameRequest) -> AnalyzeFrameResponse:
    """Prototype analysis pipeline — deterministic results from the image hash."""
    rng = _rng_for(req.image_hash, req.context)
    labels = CONTEXT_LABELS.get(req.context, CONTEXT_LABELS["road"])

    road_name = None
    district_name = None
    lat = lng = None
    road_id = req.road_id
    with SessionLocal() as session:
        road = session.get(GovRoad, road_id) if road_id else None
        if road is None:
            # Assign a deterministic road so results stay stable per image.
            roads = session.query(GovRoad).order_by(GovRoad.code).all()
            road = roads[rng.randrange(len(roads))] if roads else None
        if road is not None:
            road_id = road.id
            road_name = road.name
            district = session.get(GovDistrict, road.district_id)
            district_name = district.name if district else None
            if road.polyline:
                i = rng.randrange(max(1, len(road.polyline) - 1))
                t = rng.random()
                p1, p2 = road.polyline[i], road.polyline[min(i + 1, len(road.polyline) - 1)]
                lat = round(p1[0] + (p2[0] - p1[0]) * t, 6)
                lng = round(p1[1] + (p2[1] - p1[1]) * t, 6)

        # 1-3 detections per frame, deterministic for the same image.
        n = 1 + (rng.random() > 0.45) + (rng.random() > 0.8)
        detections: list[FrameDetection] = []
        used: set[str] = set()
        for _ in range(int(n)):
            label = rng.choice([l for l in labels if l not in used] or labels)
            used.add(label)
            sev = SEVERITY_ORDER[min(3, int(rng.random() * 4.4))]
            guidance = (
                ISSUE_RECOMMENDATIONS.get(label)
                or EMERGENCY_GUIDANCE.get(label)
                or ENVIRONMENT_GUIDANCE.get(label)
                or ("Investigate and verify on ground.", "Assign field inspection to the corridor team.")
            )
            x = round(rng.uniform(0.05, 0.6), 3)
            y = round(rng.uniform(0.15, 0.6), 3)
            detections.append(
                FrameDetection(
                    label=label,
                    severity=sev,
                    confidence=round(rng.uniform(0.72, 0.97), 2),
                    bbox=[x, y, round(rng.uniform(0.12, 0.35), 3), round(rng.uniform(0.1, 0.3), 3)],
                    recommendation=guidance[0],
                    suggested_action=guidance[1],
                )
            )

        overall = max(detections, key=lambda d: SEVERITY_ORDER.index(d.severity)).severity
        risk_map = {
            "low": "Low operational risk; log and monitor.",
            "medium": "Moderate risk to traffic flow; schedule corrective action.",
            "high": "High accident-contribution risk; prioritized response required.",
            "critical": "Critical safety risk; immediate government action required.",
        }

        # Persist detections that map to road issues so the platform data spine
        # (issues → analytics → complaints/work orders) picks them up.
        saved_ids: list[str] = []
        if req.context in ("road", "infrastructure") and road is not None and lat is not None:
            for d in detections:
                existing = (
                    session.query(GovRoadIssue)
                    .filter(GovRoadIssue.description.like(f"%[frame {req.image_hash[:12]}]%"),
                            GovRoadIssue.issue_type == d.label)
                    .first()
                )
                if existing is not None:
                    saved_ids.append(existing.id)  # same image re-analyzed — no duplicates
                    continue
                issue = GovRoadIssue(
                    issue_type=d.label,
                    category=req.context,
                    road_id=road.id,
                    district_id=road.district_id,
                    lat=lat,
                    lng=lng,
                    severity=d.severity,
                    confidence=d.confidence,
                    source="ai_detection",
                    description=f"{d.label.replace('_', ' ').capitalize()} detected via monitoring frame [frame {req.image_hash[:12]}].",
                    recommendation=d.recommendation,
                    suggested_action=d.suggested_action,
                    status="open",
                )
                session.add(issue)
                session.flush()
                saved_ids.append(issue.id)
            session.commit()

    return AnalyzeFrameResponse(
        image_hash=req.image_hash,
        context=req.context,
        road_id=road_id,
        road_name=road_name,
        district=district_name,
        lat=lat,
        lng=lng,
        analyzed_at=datetime.now(timezone.utc),
        detections=detections,
        overall_severity=overall,
        risk_summary=risk_map[overall],
        saved_issue_ids=saved_ids,
    )


class LiveTicker:
    """Background task: keeps the demo city alive.

    Every tick (~20s) it nudges traffic snapshots for a few roads; occasionally
    it spawns a fresh incident so dashboards visibly update during a demo.
    """

    def __init__(self, interval_seconds: float = 20.0) -> None:
        self._interval = interval_seconds
        self._task: asyncio.Task | None = None
        self._rng = random.Random()

    def start(self) -> None:
        if self._task is None:
            self._task = asyncio.create_task(self._run(), name="gov-live-ticker")

    async def stop(self) -> None:
        if self._task is not None:
            self._task.cancel()
            try:
                await self._task
            except asyncio.CancelledError:
                pass
            self._task = None

    async def _run(self) -> None:
        logger.info("gov live ticker started")
        while True:
            try:
                await asyncio.to_thread(self._tick)
            except Exception:  # noqa: BLE001 — a demo ticker must never kill the app
                logger.exception("live ticker tick failed")
            await asyncio.sleep(self._interval)

    def _tick(self) -> None:
        rng = self._rng
        now = datetime.now(timezone.utc)
        hour = now.hour + now.minute / 60
        # Simple Chennai rush-hour curve (IST is UTC+5:30 → shift).
        ist_hour = (hour + 5.5) % 24
        rush = 1.3 if 8 <= ist_hour <= 11 or 17 <= ist_hour <= 21 else 0.85 if 0 <= ist_hour <= 6 else 1.0

        with SessionLocal() as session:
            roads = session.query(GovRoad).all()
            for road in rng.sample(roads, k=min(6, len(roads))):
                base_density = min(92.0, road.avg_daily_traffic / 1600)
                density = min(98.0, max(6.0, base_density * rush + rng.uniform(-8, 8)))
                speed = max(7.0, 62 - density * 0.48 + rng.uniform(-4, 4))
                level = "severe" if density > 82 else "heavy" if density > 62 else "moderate" if density > 38 else "free"
                session.add(
                    GovTrafficSnapshot(
                        road_id=road.id,
                        recorded_at=now,
                        vehicle_count=int(road.avg_daily_traffic / 24 * rush * rng.uniform(0.85, 1.15)),
                        density_pct=round(density, 1),
                        avg_speed_kph=round(speed, 1),
                        congestion_level=level,
                        violations=rng.randint(0, 10) if density > 55 else rng.randint(0, 3),
                    )
                )

            # ~1 in 9 ticks: raise a fresh incident to keep feeds moving.
            if rng.random() < 0.11 and roads:
                road = rng.choice(roads)
                itype = rng.choice(["traffic", "traffic", "accident", "infrastructure", "weather"])
                sev = rng.choice(["low", "medium", "medium", "high"])
                count = session.query(GovIncident).count()
                if road.polyline:
                    p = rng.choice(road.polyline)
                    lat, lng = p[0] + rng.uniform(-0.002, 0.002), p[1] + rng.uniform(-0.002, 0.002)
                else:
                    lat = lng = None
                title = {
                    "traffic": f"Congestion building on {road.name}",
                    "accident": f"Minor accident reported on {road.name}",
                    "infrastructure": f"Asset fault reported on {road.name}",
                    "weather": f"Weather impact on {road.name}",
                }[itype]
                session.add(
                    GovIncident(
                        ref_no=f"INC-2026-{count + 1:04d}",
                        incident_type=itype,
                        title=title,
                        description=f"{title}. Auto-registered by live monitoring.",
                        severity=sev,
                        road_id=road.id,
                        district_id=road.district_id,
                        lat=lat,
                        lng=lng,
                        source="live_monitoring",
                        status="open",
                        timeline=[{"at": now.isoformat(), "label": "Detected", "detail": "Live monitoring feed"}],
                        occurred_at=now,
                    )
                )
            session.commit()


live_ticker = LiveTicker()
