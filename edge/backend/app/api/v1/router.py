"""Aggregate API router for version 1.

Each feature contributes its own router; they are all mounted under `/api/v1`.
New features (driver monitoring, road perception, ...) plug in here as they are built.
"""

from __future__ import annotations

from fastapi import APIRouter

from app.api.v1 import events, realtime, system
from app.features.accident_prediction import routes as accident_prediction
from app.features.driver_monitoring import routes as driver_monitoring
from app.features.predictive_maintenance import routes as predictive_maintenance
from app.features.mood import routes as mood
from app.features.road_perception import routes as road_perception
from app.features.sos import routes as sos
from app.features.vehicle_health import routes as vehicle_health

# GRSIP platform modules (additive — the edge-product routers above are untouched).
from app.features.gov_analyze import routes as gov_analyze
from app.features.gov_assistant import routes as gov_assistant
from app.features.gov_auth import routes as gov_auth
from app.features.gov_core import routes as gov_core
from app.features.gov_environment import routes as gov_environment
from app.features.gov_improve import routes as gov_improve
from app.features.gov_manage import routes as gov_manage
from app.features.gov_monitor import routes as gov_monitor
from app.features.gov_respond import routes as gov_respond
from app.features.gov_search import routes as gov_search

api_router = APIRouter()
api_router.include_router(system.router)
api_router.include_router(events.router)
api_router.include_router(realtime.router)
api_router.include_router(vehicle_health.router)
api_router.include_router(driver_monitoring.router)
api_router.include_router(road_perception.router)
api_router.include_router(predictive_maintenance.router)
api_router.include_router(accident_prediction.router)
api_router.include_router(sos.router)
api_router.include_router(mood.router)
api_router.include_router(gov_analyze.router)
api_router.include_router(gov_assistant.router)
api_router.include_router(gov_auth.router)
api_router.include_router(gov_core.router)
api_router.include_router(gov_environment.router)
api_router.include_router(gov_improve.router)
api_router.include_router(gov_manage.router)
api_router.include_router(gov_monitor.router)
api_router.include_router(gov_respond.router)
api_router.include_router(gov_search.router)
