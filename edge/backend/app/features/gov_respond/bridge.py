"""Event-bus bridge: NexaSecure (Prevent) advisories → GRSIP emergency pipeline.

Subscribes to the existing in-memory event bus. When the Prevent module raises
a crash-class advisory (SOS dispatched / critical accident risk), the bridge
automatically registers a GRSIP emergency + incident + notification — wiring
the full Camera → AI → Dashboard → Government Decision story end-to-end.

Purely additive: nothing in the NexaSecure event pipeline is modified.
"""

from __future__ import annotations

from datetime import datetime, timezone

from app.core.logging import get_logger
from app.db.database import SessionLocal
from app.db.gov_models import GovIncident
from app.events import event_bus
from app.events.types import AdvisoryEvent, FeatureDomain, Severity
from app.features.gov_respond.service import create_emergency

logger = get_logger("gov.bridge")

# Advisory types that represent a road emergency worth escalating to GRSIP.
_EMERGENCY_TYPES = {"sos_dispatched", "accident_risk_high", "collision_warning", "forward_collision_warning"}

# Demo vehicle position: the Prevent module has no GPS yet, so bridged
# emergencies are pinned to Kathipara Junction (major Chennai interchange).
_DEFAULT_LAT = 13.0067
_DEFAULT_LNG = 80.2010


async def _on_advisory(event: AdvisoryEvent) -> None:
    is_sos = event.domain == FeatureDomain.SOS and event.type in _EMERGENCY_TYPES
    is_critical_risk = (
        event.domain == FeatureDomain.FUSION
        and event.severity == Severity.CRITICAL
        and event.type in _EMERGENCY_TYPES
    )
    if not (is_sos or is_critical_risk):
        return

    try:
        with SessionLocal() as session:
            emergency = create_emergency(
                session,
                emergency_type="accident" if not is_sos else "vehicle_collision",
                severity="critical",
                lat=_DEFAULT_LAT,
                lng=_DEFAULT_LNG,
                description=f"Prevent module (NexaSecure AI): {event.message}",
                source="prevent_module",
            )
            count = session.query(GovIncident).count()
            now = datetime.now(timezone.utc)
            session.add(
                GovIncident(
                    ref_no=f"INC-2026-{count + 1:04d}",
                    incident_type="accident",
                    title=f"Vehicle emergency escalated from Prevent module ({emergency.ref_no})",
                    description=event.message,
                    severity="critical",
                    road_id=emergency.road_id,
                    district_id=emergency.district_id,
                    lat=_DEFAULT_LAT,
                    lng=_DEFAULT_LNG,
                    source="prevent_module",
                    status="responding",
                    timeline=[
                        {"at": now.isoformat(), "label": "Detected", "detail": "NexaSecure in-vehicle AI advisory"},
                        {"at": now.isoformat(), "label": "Escalated", "detail": "Auto-registered by GRSIP bridge"},
                    ],
                    occurred_at=now,
                )
            )
            session.commit()
        logger.info("bridged Prevent advisory %s into GRSIP emergency pipeline", event.type)
    except Exception:  # noqa: BLE001 — the bridge must never break the edge pipeline
        logger.exception("failed to bridge Prevent advisory")


def register_bridge() -> None:
    """Subscribe the bridge to the existing event bus (call once at startup)."""
    event_bus.subscribe(_on_advisory)
