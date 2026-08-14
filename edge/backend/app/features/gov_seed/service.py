"""GRSIP seed service — populates the Chennai demonstration dataset on first startup.

Deterministic (fixed RNG seed) so every fresh database produces the same coherent
city: roads score consistently with their issue counts, complaints reference real
roads, work orders reference complaints, and 90 days of history feed every trend
chart. Runs only when `gov_roads` is empty; a reseed just needs the sqlite file
(or the gov_* tables) removed.
"""

from __future__ import annotations

import random
from datetime import datetime, timedelta, timezone

from app.core.logging import get_logger
from app.db.database import SessionLocal
from app.db.gov_models import (
    GovAsset,
    GovCamera,
    GovComplaint,
    GovDepartment,
    GovDistrict,
    GovEmergencyEvent,
    GovFacility,
    GovFleetVehicle,
    GovIncident,
    GovNotification,
    GovRecommendation,
    GovRiskScore,
    GovRoad,
    GovRoadIssue,
    GovTrafficSnapshot,
    GovUser,
    GovWorkOrder,
)
from app.features.gov_auth.service import hash_password
from app.features.gov_seed import data as D

logger = get_logger("gov.seed")

SEVERITIES = ["low", "medium", "high", "critical"]


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _point_on_polyline(rng: random.Random, polyline: list[list[float]]) -> tuple[float, float]:
    """A jittered point on a random segment of a road polyline."""
    if len(polyline) < 2:
        lat, lng = polyline[0]
        return lat, lng
    i = rng.randrange(len(polyline) - 1)
    t = rng.random()
    (lat1, lng1), (lat2, lng2) = polyline[i], polyline[i + 1]
    lat = lat1 + (lat2 - lat1) * t + rng.uniform(-0.0015, 0.0015)
    lng = lng1 + (lng2 - lng1) * t + rng.uniform(-0.0015, 0.0015)
    return round(lat, 6), round(lng, 6)


def _severity(rng: random.Random, weight: int) -> str:
    """Weighted severity: higher weight skews toward high/critical."""
    roll = rng.random() + weight * 0.12
    if roll > 1.15:
        return "critical"
    if roll > 0.92:
        return "high"
    if roll > 0.55:
        return "medium"
    return "low"


def seed_if_empty() -> None:
    """Populate the Chennai dataset when the platform tables are empty."""
    with SessionLocal() as session:
        if session.query(GovRoad).first() is not None:
            return

    rng = random.Random(20260804)
    now = _now()
    logger.info("seeding GRSIP Chennai demonstration dataset...")

    with SessionLocal() as session:
        # ---- Departments -------------------------------------------------
        dept_by_code: dict[str, GovDepartment] = {}
        for name, code, head, contact, desc in D.DEPARTMENTS:
            dept = GovDepartment(name=name, code=code, head_officer=head, contact=contact, description=desc)
            session.add(dept)
            dept_by_code[code] = dept
        session.flush()

        # ---- Users -------------------------------------------------------
        pwd = hash_password(D.DEMO_PASSWORD)
        for username, full_name, role, dept_code, designation, email in D.USERS:
            session.add(
                GovUser(
                    username=username,
                    password_hash=pwd,
                    full_name=full_name,
                    role=role,
                    department_id=dept_by_code[dept_code].id,
                    designation=designation,
                    email=email,
                )
            )

        # ---- Districts ---------------------------------------------------
        district_by_code: dict[str, GovDistrict] = {}
        for name, code, population, area, lat, lng in D.DISTRICTS:
            dist = GovDistrict(name=name, code=code, population=population, area_sq_km=area, lat=lat, lng=lng)
            session.add(dist)
            district_by_code[code] = dist
        session.flush()

        # ---- Roads -------------------------------------------------------
        roads: list[GovRoad] = []
        for name, code, dist_code, road_type, length, lanes, polyline, adt in D.ROADS:
            road = GovRoad(
                name=name,
                code=code,
                district_id=district_by_code[dist_code].id,
                road_type=road_type,
                length_km=length,
                lanes=lanes,
                polyline=polyline,
                avg_daily_traffic=adt,
                accident_count_year=0,  # filled below from incident history
            )
            session.add(road)
            roads.append(road)
        session.flush()

        # ---- Cameras (~60) ----------------------------------------------
        source_types = ["gov_cctv", "highway", "traffic", "municipality", "smart_city"]
        cam_no = 0
        for road in roads:
            n_cams = 3 if road.road_type == "highway" else (2 if road.road_type == "arterial" else 1)
            for _ in range(n_cams):
                cam_no += 1
                lat, lng = _point_on_polyline(rng, road.polyline)
                online = rng.random() > 0.08
                session.add(
                    GovCamera(
                        name=f"{road.name.split('(')[0].strip()} Cam {cam_no:03d}",
                        code=f"CAM-{cam_no:03d}",
                        road_id=road.id,
                        district_id=road.district_id,
                        source_type=rng.choice(source_types),
                        lat=lat,
                        lng=lng,
                        status="online" if online else rng.choice(["offline", "maintenance"]),
                        resolution=rng.choice(["1080p", "1080p", "4K", "720p"]),
                        last_heartbeat_at=now - timedelta(seconds=rng.randint(5, 900)) if online else now - timedelta(hours=rng.randint(4, 96)),
                    )
                )

        # ---- Facilities --------------------------------------------------
        for name, ftype, dist_code, lat, lng, contact, capacity in D.FACILITIES:
            session.add(
                GovFacility(
                    name=name, facility_type=ftype, district_id=district_by_code[dist_code].id,
                    lat=lat, lng=lng, contact=contact, capacity=capacity,
                )
            )

        # ---- Road issues (~200, spread over last 90 days) ---------------
        issues: list[GovRoadIssue] = []
        issue_count_by_road: dict[str, int] = {r.id: 0 for r in roads}
        for _ in range(200):
            road = rng.choice(roads)
            itype, category, weight = rng.choice(D.ROAD_ISSUE_TYPES)
            sev = _severity(rng, weight)
            lat, lng = _point_on_polyline(rng, road.polyline)
            age_days = rng.random() ** 1.6 * 90  # skew recent
            detected = now - timedelta(days=age_days, minutes=rng.randint(0, 1440))
            rec, action = D.ISSUE_RECOMMENDATIONS[itype]
            resolved = age_days > 20 and rng.random() < 0.55
            status = "resolved" if resolved else rng.choice(["open", "open", "verified", "in_repair"])
            issue = GovRoadIssue(
                issue_type=itype,
                category=category,
                road_id=road.id,
                district_id=road.district_id,
                lat=lat,
                lng=lng,
                severity=sev,
                confidence=round(rng.uniform(0.78, 0.98), 2),
                source=rng.choice(["ai_detection"] * 6 + ["citizen", "officer", "inspection"]),
                description=f"{itype.replace('_', ' ').capitalize()} detected on {road.name}.",
                recommendation=rec,
                suggested_action=action,
                status=status,
                detected_at=detected,
                created_at=detected,
            )
            session.add(issue)
            issues.append(issue)
            if status != "resolved":
                issue_count_by_road[road.id] += 1
        session.flush()

        # ---- Road scores derived from open issues -----------------------
        for road in roads:
            open_issues = issue_count_by_road[road.id]
            base = rng.uniform(78, 95)
            road.health_score = round(max(22, base - open_issues * rng.uniform(4.5, 7.5)), 1)
            road.infra_score = round(max(30, rng.uniform(70, 96) - open_issues * rng.uniform(2, 5)), 1)
            congestion_penalty = min(40.0, road.avg_daily_traffic / 4200)
            road.traffic_score = round(max(25, rng.uniform(88, 98) - congestion_penalty), 1)
            road.safety_score = round(road.health_score * 0.4 + road.infra_score * 0.25 + road.traffic_score * 0.35, 1)
            if road.safety_score < 45:
                road.risk_level = "critical"
            elif road.safety_score < 58:
                road.risk_level = "high"
            elif road.safety_score < 72:
                road.risk_level = "medium"
            else:
                road.risk_level = "low"

        # ---- Traffic history: hourly-ish snapshots, 90 days, per road ---
        # One snapshot per road per day at peak + off-peak keeps volume sane
        # (~40 roads * 90 days * 3 = ~10.8k rows) while giving real trends.
        for road in roads:
            base_density = min(92.0, road.avg_daily_traffic / 1600)
            for day in range(90):
                date = now - timedelta(days=89 - day)
                for hour, factor in ((9, 1.25), (14, 0.85), (19, 1.35)):
                    at = date.replace(hour=hour, minute=rng.randint(0, 59), second=0, microsecond=0)
                    weekday_factor = 0.7 if at.weekday() >= 6 else 1.0
                    density = min(98.0, max(8.0, base_density * factor * weekday_factor + rng.uniform(-9, 9)))
                    speed = max(8.0, 62 - density * 0.48 + rng.uniform(-5, 5))
                    level = "severe" if density > 82 else "heavy" if density > 62 else "moderate" if density > 38 else "free"
                    session.add(
                        GovTrafficSnapshot(
                            road_id=road.id,
                            recorded_at=at,
                            created_at=at,
                            vehicle_count=int(road.avg_daily_traffic / 24 * factor * weekday_factor * rng.uniform(0.8, 1.2)),
                            density_pct=round(density, 1),
                            avg_speed_kph=round(speed, 1),
                            congestion_level=level,
                            violations=rng.randint(0, 14) if density > 55 else rng.randint(0, 4),
                        )
                    )

        # ---- Complaints (~80) -------------------------------------------
        complaints: list[GovComplaint] = []
        dept_codes = list(dept_by_code)
        for i in range(80):
            road = rng.choice(roads)
            category = rng.choice(D.COMPLAINT_CATEGORIES)
            source = rng.choice(["ai"] * 3 + ["citizen"] * 5 + ["officer"] * 2)
            age_days = rng.random() ** 1.4 * 60
            created = now - timedelta(days=age_days, minutes=rng.randint(0, 1440))
            status = "open"
            resolved_at = None
            if age_days > 25 and rng.random() < 0.6:
                status = rng.choice(["resolved", "closed"])
                resolved_at = created + timedelta(days=rng.uniform(2, 12))
            elif age_days > 6 and rng.random() < 0.55:
                status = rng.choice(["assigned", "in_progress"])
            lat, lng = _point_on_polyline(rng, road.polyline)
            priority = _severity(rng, 2)
            complaint = GovComplaint(
                ref_no=f"CMP-2026-{i + 101:04d}",
                title=f"{category} reported on {road.name}",
                description=(
                    f"{category} reported near {road.name}. "
                    + ("Automatically raised by AI detection with photographic evidence."
                       if source == "ai" else
                       "Reported with location and photo via the citizen portal."
                       if source == "citizen" else
                       "Logged by field officer during routine inspection.")
                ),
                category=category,
                source=source,
                priority=priority,
                road_id=road.id,
                district_id=road.district_id,
                department_id=dept_by_code[rng.choice(dept_codes)].id,
                lat=lat,
                lng=lng,
                citizen_name=rng.choice(D.CITIZEN_NAMES) if source == "citizen" else "",
                assigned_to=rng.choice(D.ENGINEERS) if status in ("assigned", "in_progress", "resolved", "closed") else "",
                status=status,
                resolved_at=resolved_at,
                created_at=created,
            )
            session.add(complaint)
            complaints.append(complaint)
        session.flush()

        # ---- Work orders (~50) ------------------------------------------
        wo_sources = [i for i in issues if i.status in ("verified", "in_repair", "resolved")]
        rng.shuffle(wo_sources)
        for i, issue in enumerate(wo_sources[:50]):
            created = issue.detected_at + timedelta(days=rng.uniform(0.5, 4))
            wo_status = {
                "verified": rng.choice(["created", "assigned"]),
                "in_repair": "in_progress",
                "resolved": rng.choice(["completed", "verified", "closed"]),
            }[issue.status]
            completed_at = created + timedelta(days=rng.uniform(3, 18)) if wo_status in ("completed", "verified", "closed") else None
            cost_base = {"low": 60_000, "medium": 180_000, "high": 450_000, "critical": 900_000}[issue.severity]
            session.add(
                GovWorkOrder(
                    ref_no=f"WO-2026-{i + 501:04d}",
                    title=f"Repair: {issue.issue_type.replace('_', ' ')} — {next(r.name for r in roads if r.id == issue.road_id)}",
                    issue_id=issue.id,
                    road_id=issue.road_id,
                    district_id=issue.district_id,
                    department_id=dept_by_code[rng.choice(["GCC", "PWD", "TRN"])].id,
                    priority=issue.severity,
                    assigned_engineer=rng.choice(D.ENGINEERS) if wo_status != "created" else "",
                    estimated_cost=round(cost_base * rng.uniform(0.6, 1.7), -3),
                    deadline=created + timedelta(days={"low": 30, "medium": 21, "high": 10, "critical": 3}[issue.severity]),
                    status=wo_status,
                    completed_at=completed_at,
                    created_at=created,
                )
            )

        # ---- Incidents (~30 current + history for trends) ----------------
        incident_types = ["accident", "traffic", "infrastructure", "weather", "emergency", "complaint"]
        accident_by_road: dict[str, int] = {r.id: 0 for r in roads}
        inc_no = 0
        for _ in range(120):  # 90-day history; ~30 remain open
            inc_no += 1
            road = rng.choice(roads)
            itype = rng.choice(incident_types + ["accident", "traffic"])  # skew common types
            age_days = rng.random() ** 1.2 * 90
            occurred = now - timedelta(days=age_days, minutes=rng.randint(0, 1440))
            sev = _severity(rng, 3 if itype in ("accident", "emergency") else 2)
            resolved = age_days > 1.5 and rng.random() < 0.8
            lat, lng = _point_on_polyline(rng, road.polyline)
            if itype == "accident":
                accident_by_road[road.id] += 1
            title = {
                "accident": f"Vehicle accident on {road.name}",
                "traffic": f"Severe congestion on {road.name}",
                "infrastructure": f"Infrastructure failure on {road.name}",
                "weather": f"Weather hazard affecting {road.name}",
                "emergency": f"Emergency response on {road.name}",
                "complaint": f"Escalated complaint on {road.name}",
            }[itype]
            timeline = [
                {"at": occurred.isoformat(), "label": "Detected", "detail": "Reported to the platform"},
                {"at": (occurred + timedelta(minutes=rng.randint(2, 15))).isoformat(), "label": "Verified", "detail": "Confirmed by control room"},
            ]
            if resolved:
                timeline.append({
                    "at": (occurred + timedelta(hours=rng.uniform(0.5, 8))).isoformat(),
                    "label": "Resolved", "detail": "Closed after field action",
                })
            session.add(
                GovIncident(
                    ref_no=f"INC-2026-{inc_no:04d}",
                    incident_type=itype,
                    title=title,
                    description=f"{title}. Severity assessed as {sev}.",
                    severity=sev,
                    road_id=road.id,
                    district_id=road.district_id,
                    lat=lat,
                    lng=lng,
                    source="ai_detection" if rng.random() < 0.6 else "control_room",
                    status="resolved" if resolved else rng.choice(["open", "verifying", "responding"]),
                    timeline=timeline,
                    occurred_at=occurred,
                    created_at=occurred,
                    resolved_at=occurred + timedelta(hours=rng.uniform(0.5, 10)) if resolved else None,
                )
            )
        for road in roads:
            road.accident_count_year = accident_by_road[road.id] * 3 + rng.randint(0, 6)

        # ---- Emergencies (~14, mix of active + resolved) -----------------
        hospitals = [f for f in D.FACILITIES if f[1] == "hospital"]
        police = [f for f in D.FACILITIES if f[1] == "police"]
        etypes = ["accident", "vehicle_collision", "road_block", "fire", "medical"]
        for i in range(14):
            road = rng.choice(roads)
            lat, lng = _point_on_polyline(rng, road.polyline)
            age_hours = rng.random() ** 1.3 * 72
            occurred = now - timedelta(hours=age_hours)
            sev = _severity(rng, 4)
            resolved = age_hours > 5 and rng.random() < 0.7
            nearest_h = min(hospitals, key=lambda f: (f[3] - lat) ** 2 + (f[4] - lng) ** 2)
            nearest_p = min(police, key=lambda f: (f[3] - lat) ** 2 + (f[4] - lng) ** 2)
            session.add(
                GovEmergencyEvent(
                    ref_no=f"EMG-2026-{i + 301:04d}",
                    emergency_type=rng.choice(etypes),
                    severity=sev,
                    road_id=road.id,
                    district_id=road.district_id,
                    lat=lat,
                    lng=lng,
                    description=f"{sev.capitalize()}-severity emergency on {road.name}; response coordinated via 108 network.",
                    source=rng.choice(["ai_detection", "108_call", "police_report"]),
                    nearest_hospital=nearest_h[0],
                    nearest_police=nearest_p[0],
                    eta_minutes=round(rng.uniform(4, 18), 1),
                    dispatch_log=[
                        {"at": occurred.isoformat(), "unit": "Control Room", "action": "Emergency registered and triaged"},
                        {"at": (occurred + timedelta(minutes=2)).isoformat(), "unit": "108 EMS", "action": "Nearest ambulance dispatched"},
                        {"at": (occurred + timedelta(minutes=3)).isoformat(), "unit": nearest_p[0], "action": "Patrol unit alerted"},
                    ],
                    status="resolved" if resolved else rng.choice(["detected", "dispatched", "responding"]),
                    occurred_at=occurred,
                    created_at=occurred,
                    resolved_at=occurred + timedelta(hours=rng.uniform(1, 6)) if resolved else None,
                )
            )

        # ---- Fleet vehicles ---------------------------------------------
        for reg_no, vtype, dept_code, driver in D.FLEET:
            road = rng.choice([r for r in roads if len(r.polyline) >= 3])
            progress = rng.random()
            lat, lng = _point_on_polyline(rng, road.polyline)
            session.add(
                GovFleetVehicle(
                    reg_no=reg_no,
                    vehicle_type=vtype,
                    department_id=dept_by_code[dept_code].id,
                    driver_name=driver,
                    lat=lat,
                    lng=lng,
                    heading=rng.uniform(0, 360),
                    speed_kph=rng.uniform(18, 55),
                    fuel_pct=round(rng.uniform(35, 98), 1),
                    health_pct=round(rng.uniform(62, 99), 1),
                    current_route=road.name,
                    route_road_id=road.id,
                    route_progress=progress,
                    route_direction=rng.choice([1, -1]),
                    status=rng.choice(["on_duty"] * 6 + ["idle"] * 3 + ["maintenance"]),
                )
            )

        # ---- Assets (~150) ----------------------------------------------
        asset_no = 0
        bridge_i = 0
        for asset_type, prefix, count in D.ASSET_TYPES:
            for _ in range(count):
                asset_no += 1
                road = rng.choice(roads)
                lat, lng = _point_on_polyline(rng, road.polyline)
                condition = rng.choice(["good"] * 5 + ["fair"] * 3 + ["poor"] * 2 + ["critical"])
                if asset_type == "bridge" and bridge_i < len(D.BRIDGE_NAMES):
                    name = D.BRIDGE_NAMES[bridge_i]
                    bridge_i += 1
                else:
                    name = f"{prefix} — {road.name.split('(')[0].strip()}"
                install_year = rng.randint(2005, 2024)
                history = []
                for _h in range(rng.randint(0, 3)):
                    h_at = now - timedelta(days=rng.randint(60, 900))
                    history.append({
                        "at": h_at.date().isoformat(),
                        "work": rng.choice(["Preventive maintenance", "Component replacement", "Repainting/recalibration", "Structural inspection"]),
                        "cost": int(rng.uniform(8, 120) * 1000),
                    })
                session.add(
                    GovAsset(
                        asset_code=f"AST-{asset_no:04d}",
                        asset_type=asset_type,
                        name=name,
                        road_id=road.id,
                        district_id=road.district_id,
                        lat=lat,
                        lng=lng,
                        condition=condition,
                        last_inspection_at=now - timedelta(days=rng.randint(10, 300)),
                        install_year=install_year,
                        maintenance_history=sorted(history, key=lambda h: h["at"], reverse=True),
                        status="operational" if condition in ("good", "fair") else rng.choice(["needs_repair", "under_maintenance"]),
                    )
                )

        # ---- Risk scores (roads + districts + city) ----------------------
        for road in roads:
            risk = round(100 - road.safety_score, 1)
            level = road.risk_level
            open_count = issue_count_by_road[road.id]
            session.add(
                GovRiskScore(
                    entity_type="road",
                    entity_id=road.id,
                    score=risk,
                    level=level,
                    reason=(
                        f"{open_count} unresolved road issue(s), {road.accident_count_year} accidents in the last year, "
                        f"average daily traffic of {road.avg_daily_traffic:,} vehicles."
                    ),
                    confidence=round(rng.uniform(0.82, 0.96), 2),
                    recommendation=(
                        "Immediate corridor inspection and prioritized repairs recommended."
                        if level in ("high", "critical")
                        else "Continue scheduled monitoring; no immediate intervention required."
                    ),
                )
            )
        for dist in district_by_code.values():
            d_roads = [r for r in roads if r.district_id == dist.id]
            if not d_roads:
                continue
            avg_risk = sum(100 - r.safety_score for r in d_roads) / len(d_roads)
            level = "critical" if avg_risk > 55 else "high" if avg_risk > 42 else "medium" if avg_risk > 28 else "low"
            session.add(
                GovRiskScore(
                    entity_type="district",
                    entity_id=dist.id,
                    score=round(avg_risk, 1),
                    level=level,
                    reason=f"Aggregated over {len(d_roads)} monitored road(s) in {dist.name} zone.",
                    confidence=0.9,
                    recommendation=(
                        f"Deploy focused enforcement and repair crews in {dist.name}."
                        if level in ("high", "critical")
                        else f"{dist.name} zone within acceptable risk band."
                    ),
                )
            )
        city_risk = sum(100 - r.safety_score for r in roads) / len(roads)
        session.add(
            GovRiskScore(
                entity_type="city",
                entity_id="chennai",
                score=round(city_risk, 1),
                level="high" if city_risk > 42 else "medium" if city_risk > 28 else "low",
                reason=f"City-wide aggregate across {len(roads)} monitored corridors and 15 zones.",
                confidence=0.93,
                recommendation="Prioritize the top-5 highest-risk corridors for the next budget cycle.",
            )
        )

        # ---- AI recommendations (~18) ------------------------------------
        rec_templates = [
            ("repair_road", "Resurface {road}", "infrastructure",
             "Road health score of {health} with {issues} open issues. Surface distress accelerates under {adt:,} daily vehicles; deferred repair compounds cost by an estimated 2.8x."),
            ("install_speed_breaker", "Install speed calming on {road}", "infrastructure",
             "Accident cluster analysis shows {acc} incidents in 12 months concentrated near pedestrian activity. Speed tables reduce fatal risk at comparable sites by ~40%."),
            ("install_traffic_signal", "Signalize junction on {road}", "infrastructure",
             "Conflict-point analysis indicates unsignalized turning movements during peak density above 75%. A signal with protected phases removes the dominant collision pattern."),
            ("increase_lighting", "Upgrade street lighting on {road}", "infrastructure",
             "Night-time incident share exceeds 45% on this corridor while lighting assets report {poor} units in poor condition. LED retrofit restores visibility standards."),
            ("increase_patrol", "Increase police patrol on {road}", "enforcement",
             "Violation counts trend 3x the city median at peak hours. Visible enforcement is the fastest available intervention while engineering works are tendered."),
            ("deploy_ambulance", "Pre-position ambulance near {road}", "policy",
             "Emergency response ETA to this corridor averages above 12 minutes. A stationed 108 unit inside the zone cuts projected response time by ~45%."),
            ("close_road", "Temporary closure/diversion on {road}", "policy",
             "Critical structural issues remain unresolved. Controlled diversion eliminates exposure while repairs complete; modeled network delay is within tolerance."),
        ]
        risky_roads = sorted(roads, key=lambda r: r.safety_score)[:18]
        for i, road in enumerate(risky_roads):
            rec_type, title_t, category, reason_t = rec_templates[i % len(rec_templates)]
            session.add(
                GovRecommendation(
                    rec_type=rec_type,
                    title=title_t.format(road=road.name),
                    reasoning=reason_t.format(
                        road=road.name,
                        health=road.health_score,
                        issues=issue_count_by_road[road.id],
                        adt=road.avg_daily_traffic,
                        acc=road.accident_count_year,
                        poor=rng.randint(3, 12),
                    ),
                    road_id=road.id,
                    district_id=road.district_id,
                    priority="critical" if road.risk_level == "critical" else "high" if road.risk_level == "high" else "medium",
                    confidence=round(rng.uniform(0.8, 0.95), 2),
                    estimated_cost=round(rng.uniform(2, 95) * 100_000, -4),
                    estimated_impact=rng.choice([
                        "Projected 25–40% reduction in corridor accidents",
                        "Restores road health score above 75 within one quarter",
                        "Cuts emergency response time by up to 45%",
                        "Removes dominant collision pattern at the junction",
                    ]),
                    category=category,
                    status=rng.choice(["proposed"] * 6 + ["approved", "in_progress"]),
                )
            )

        # ---- Notifications (~24 recent) ----------------------------------
        notif_templates = [
            ("emergency", "crit", "Emergency dispatched", "108 unit dispatched to {road}; ETA {eta} min."),
            ("complaint", "warn", "Complaint escalated", "Complaint on {road} crossed SLA and was escalated."),
            ("repair", "info", "Work order updated", "Repair on {road} moved to in-progress."),
            ("traffic", "warn", "Heavy congestion", "Traffic density above 80% on {road}."),
            ("weather", "warn", "Weather advisory", "Reduced visibility expected on coastal corridors."),
            ("system", "info", "Camera restored", "CCTV feed on {road} back online."),
        ]
        for i in range(24):
            cat, sev, title, body_t = notif_templates[i % len(notif_templates)]
            road = rng.choice(roads)
            session.add(
                GovNotification(
                    category=cat,
                    title=title,
                    body=body_t.format(road=road.name, eta=rng.randint(4, 15)),
                    severity={"crit": "critical", "warn": "warning", "info": "info"}[sev],
                    recipient_department_id=dept_by_code[rng.choice(list(dept_by_code))].id,
                    channel="dashboard",
                    read=rng.random() < 0.4,
                    link=rng.choice(["/respond/incidents", "/respond/complaints", "/monitor/road", "/manage/city"]),
                    created_at=now - timedelta(hours=rng.uniform(0.2, 48)),
                )
            )

        session.commit()

    logger.info("GRSIP Chennai dataset seeded.")
