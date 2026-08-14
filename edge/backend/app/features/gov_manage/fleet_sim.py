"""GRSIP fleet simulator — moves government vehicles along real road polylines.

Working prototype for fleet GPS: every tick each on-duty vehicle advances along
its assigned road's polyline (bouncing at the ends), with speed/fuel drifting
realistically. Architected like a GPS-device gateway so a real tracking system
can replace the tick source without touching the API or UI.
"""

from __future__ import annotations

import asyncio
import math
import random

from app.core.logging import get_logger
from app.db.database import SessionLocal
from app.db.gov_models import GovFleetVehicle, GovRoad

logger = get_logger("gov.fleet")


def _interpolate(polyline: list[list[float]], t: float) -> tuple[float, float, float]:
    """Position + heading at progress t (0..1) along a polyline."""
    if len(polyline) < 2:
        return polyline[0][0], polyline[0][1], 0.0
    # Uniform segment parametrization is good enough for a city-scale demo.
    seg_count = len(polyline) - 1
    pos = min(t * seg_count, seg_count - 1e-6)
    i = int(pos)
    frac = pos - i
    (lat1, lng1), (lat2, lng2) = polyline[i], polyline[i + 1]
    lat = lat1 + (lat2 - lat1) * frac
    lng = lng1 + (lng2 - lng1) * frac
    heading = (math.degrees(math.atan2(lng2 - lng1, lat2 - lat1)) + 360) % 360
    return lat, lng, heading


class FleetSimulator:
    """Background task: advance simulated GPS positions every few seconds."""

    def __init__(self, interval_seconds: float = 4.0) -> None:
        self._interval = interval_seconds
        self._task: asyncio.Task | None = None
        self._rng = random.Random()

    def start(self) -> None:
        if self._task is None:
            self._task = asyncio.create_task(self._run(), name="gov-fleet-sim")

    async def stop(self) -> None:
        if self._task is not None:
            self._task.cancel()
            try:
                await self._task
            except asyncio.CancelledError:
                pass
            self._task = None

    async def _run(self) -> None:
        logger.info("gov fleet simulator started")
        while True:
            try:
                await asyncio.to_thread(self._tick)
            except Exception:  # noqa: BLE001 — the simulator must never kill the app
                logger.exception("fleet tick failed")
            await asyncio.sleep(self._interval)

    def _tick(self) -> None:
        rng = self._rng
        with SessionLocal() as session:
            roads = {r.id: r for r in session.query(GovRoad).all() if r.polyline and len(r.polyline) >= 2}
            if not roads:
                return
            vehicles = session.query(GovFleetVehicle).all()
            for v in vehicles:
                if v.status == "maintenance":
                    v.speed_kph = 0.0
                    continue
                if v.status == "idle" and rng.random() < 0.9:
                    v.speed_kph = 0.0
                    continue  # idle vehicles occasionally resume duty below

                road = roads.get(v.route_road_id or "")
                if road is None or rng.random() < 0.02:  # reassign route occasionally
                    road = rng.choice(list(roads.values()))
                    v.route_road_id = road.id
                    v.current_route = road.name
                    v.route_progress = rng.random()
                    v.route_direction = rng.choice([1, -1])

                # Advance progress proportionally to speed and road length.
                v.speed_kph = max(12.0, min(72.0, v.speed_kph + rng.uniform(-6, 6)))
                km_per_tick = v.speed_kph * (self._interval / 3600)
                delta = km_per_tick / max(0.5, road.length_km)
                progress = v.route_progress + delta * v.route_direction
                if progress >= 1.0:
                    progress = 1.0
                    v.route_direction = -1
                elif progress <= 0.0:
                    progress = 0.0
                    v.route_direction = 1
                v.route_progress = progress

                lat, lng, heading = _interpolate(road.polyline, progress)
                v.lat = round(lat, 6)
                v.lng = round(lng, 6)
                v.heading = round(heading if v.route_direction == 1 else (heading + 180) % 360, 1)
                v.fuel_pct = round(max(4.0, v.fuel_pct - km_per_tick * rng.uniform(0.05, 0.12)), 2)
                if v.fuel_pct < 8:
                    v.fuel_pct = round(rng.uniform(85, 100), 1)  # refuelled

                if v.status == "idle":
                    v.status = "on_duty"
            session.commit()


fleet_simulator = FleetSimulator()
