"""LLM layer for the AI Knowledge Hub (OpenAI-compatible endpoint).

The officer's question is answered by an LLM grounded in a live snapshot of
platform data. Any failure (no key, no balance, timeout, provider overload)
falls back silently to the data-driven intent engine so the demo never breaks.
"""

from __future__ import annotations

import httpx

from app.core.config import get_settings
from app.core.logging import get_logger
from app.db.database import SessionLocal
from app.db.gov_models import (
    GovComplaint,
    GovDistrict,
    GovEmergencyEvent,
    GovIncident,
    GovRecommendation,
    GovRoad,
    GovRoadIssue,
    GovWeatherRecord,
    GovWorkOrder,
)
from app.features.gov_assistant.service import AssistantAnswer, ask as intent_ask

logger = get_logger("gov.assistant.llm")

SYSTEM_PROMPT = (
    "You are the AI Knowledge Hub of the Government Road Safety Intelligence Platform (GRSIP) "
    "for Greater Chennai, used by government officers in a command center. "
    "Answer ONLY from the platform data snapshot provided. Never invent roads, numbers or facts. "
    "If the data doesn't cover the question, say so professionally and suggest what you can answer. "
    "Be concise (2-5 sentences), formal, and action-oriented. Use ₹ for costs."
)


def _data_snapshot() -> str:
    """Compact live snapshot of the platform DB for grounding the LLM."""
    with SessionLocal() as session:
        districts = {d.id: d.name for d in session.query(GovDistrict).all()}
        roads = session.query(GovRoad).order_by(GovRoad.safety_score).all()
        lines = ["## Roads (worst 12 by safety score)"]
        for r in roads[:12]:
            open_issues = session.query(GovRoadIssue).filter(
                GovRoadIssue.road_id == r.id, GovRoadIssue.status.in_(["open", "verified", "in_repair"])
            ).count()
            lines.append(
                f"- {r.name} ({districts.get(r.district_id, '')}): safety {r.safety_score}/100, "
                f"risk {r.risk_level}, {r.accident_count_year} accidents/12m, {open_issues} open issues"
            )
        open_c = session.query(GovComplaint).filter(GovComplaint.status.in_(["open", "assigned", "in_progress"]))
        lines.append(f"\n## Complaints: {open_c.count()} pending "
                     f"({open_c.filter(GovComplaint.priority.in_(['high', 'critical'])).count()} high/critical)")
        for c in open_c.order_by(GovComplaint.created_at.desc()).limit(5).all():
            lines.append(f"- {c.ref_no}: {c.title} [{c.priority}, {c.status}]")
        emergencies = session.query(GovEmergencyEvent).filter(
            GovEmergencyEvent.status.in_(["detected", "dispatched", "responding"])).all()
        lines.append(f"\n## Active emergencies: {len(emergencies)}")
        for e in emergencies[:5]:
            lines.append(f"- {e.ref_no}: {e.emergency_type} [{e.severity}] near {e.nearest_hospital}, ETA {e.eta_minutes}min")
        incidents = session.query(GovIncident).filter(GovIncident.status.in_(["open", "verifying", "responding"])).count()
        wo = session.query(GovWorkOrder).filter(GovWorkOrder.status.in_(["created", "assigned", "in_progress"])).count()
        lines.append(f"\n## Live incidents: {incidents} | Pending work orders: {wo}")
        w = session.query(GovWeatherRecord).order_by(GovWeatherRecord.recorded_at.desc()).first()
        if w:
            lines.append(f"## Weather: {w.condition}, {w.temperature_c:.0f}°C, visibility {w.visibility_km}km, risk {w.weather_risk}")
        recs = [r for r in session.query(GovRecommendation).all() if r.status == "proposed"][:5]
        lines.append(f"\n## Top AI recommendations ({len(recs)} shown)")
        for r in recs:
            lines.append(f"- {r.title} [{r.priority}] est ₹{r.estimated_cost:,.0f}: {r.reasoning[:110]}")
        return "\n".join(lines)


async def ask_llm(question: str) -> AssistantAnswer:
    """LLM-grounded answer; falls back to the intent engine on any failure."""
    settings = get_settings()
    if not settings.llm_api_key:
        return intent_ask(question)
    try:
        async with httpx.AsyncClient(timeout=45.0) as client:
            res = await client.post(
                f"{settings.llm_base_url}/chat/completions",
                headers={"Authorization": f"Bearer {settings.llm_api_key}"},
                json={
                    "model": settings.llm_model,
                    "messages": [
                        {"role": "system", "content": SYSTEM_PROMPT},
                        {"role": "user", "content": f"PLATFORM DATA SNAPSHOT:\n{_data_snapshot()}\n\nOFFICER QUESTION: {question}"},
                    ],
                    "max_tokens": 400,
                    "temperature": 0.3,
                },
            )
            res.raise_for_status()
            body = res.json()
            text = body["choices"][0]["message"]["content"].strip()
            if not text:
                raise ValueError("empty completion")
            return AssistantAnswer(intent="llm", answer=text)
    except Exception as exc:  # noqa: BLE001 — degrade gracefully to the intent engine
        logger.warning("LLM unavailable (%s); falling back to intent engine", exc)
        return intent_ask(question)
