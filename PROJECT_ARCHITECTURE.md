# NexaSecure AI + GRSIP — Project Architecture

> Two products, one codebase.
> **NexaSecure AI** — advisory-only, privacy-first in-vehicle driver-assistance platform.
> **GRSIP** — Government Road Safety Intelligence Platform (7-module command centre).
> Real AI/CV detection runs **in the browser**; the edge backend fuses, decides, stores, and streams.
> _Last updated: 2026-08-07_

---

## 1. What this system is

This repo contains **two products** built on the same FastAPI backend:

**NexaSecure AI** is an in-vehicle **driver-assistance and safety** platform. It watches the driver
(drowsiness, distraction), the road (signs, hazards, lane, forward collision), and the vehicle
(OBD health, predictive maintenance), **fuses** those signals into a crash-risk score, and can
**auto-arm an SOS** sequence — all while:

- **Edge-first** — everything that can run locally runs locally.
- **Privacy-first** — raw video/biometrics never leave the browser; only structured metadata is stored.
- **Advisory-only** — it *alerts* the driver, never controls the car, and reads vehicle data read-only.

**GRSIP** (Government Road Safety Intelligence Platform) is a government command-centre UI on top
of the same backend, providing city-wide oversight of Chennai's road network across 7 modules:
Command Center · Prevent · Monitor · Analyze · Respond · Manage · Improve.

---

## 2. Three-tier topology

```
┌──────────────────────────────────────────────────────────────────────────────┐
│                              IN THE VEHICLE (edge device)                      │
│                                                                                │
│   ┌───────────────────────────┐         ┌──────────────────────────────────┐  │
│   │   BROWSER (PWA dashboard)  │         │     LOCAL BACKEND (FastAPI)       │  │
│   │   React + TS + Vite        │  HTTP   │                                   │  │
│   │                            │ ───────▶│  /api/v1  REST + WebSocket        │  │
│   │  In-browser detection:     │  REST   │                                   │  │
│   │   • MediaPipe FaceLandmark │ ingest  │  feature monitors ─▶ decision     │  │
│   │   • MediaPipe COCO object  │ ───────▶│  engine ─▶ event bus ─┬─▶ SQLite  │  │
│   │   • OpenCV.js lane CV      │         │                       └─▶ WS push │  │
│   │   • TF.js GTSRB (opt-in)   │◀─────── │                                   │  │
│   │                            │   WS    │  Read-only OBD-II serial driver   │  │
│   │  Raw frames STAY here ─────┼─ never ─┼─▶ (ELM327, mode-01 reads only)    │  │
│   └───────────────────────────┘  leave  └──────────────────────────────────┘  │
│                                                                                │
└───────────────────────────────────────────────────┬────────────────────────────┘
                                                     │  opt-in only, never required
                                                     ▼  for in-car safety
┌──────────────────────────────────────────────────────────────────────────────┐
│                              CLOUD (opt-in, off by default)                     │
│   update-server · fleet-management · sos-relay · anonymized analytics          │
└──────────────────────────────────────────────────────────────────────────────┘
```

| Tier | Where | Responsibility |
|------|-------|----------------|
| **Browser PWA** | In the vehicle | Capture camera, run all AI/CV locally, render dashboard, play wake-up audio. Raw video never leaves. |
| **Local backend** | Same device | REST + WebSocket API, feature monitors, decision engine, event storage, SOS logic, read-only OBD. |
| **Cloud (opt-in)** | Remote | Updates, fleet mgmt, SOS relay, anonymized analytics. Never required for safety; off by default. |

---

## 3. End-to-end data flow (one feature)

```
 ┌─────────────┐   browser detection   ┌──────────────┐   POST /…/ingest   ┌───────────────┐
 │  camera /   │ ────────────────────▶ │  in-browser  │ ─────────────────▶ │ feature       │
 │  OBD adapter│   (MediaPipe/OpenCV)  │  detector    │   structured nums  │ monitor       │
 └─────────────┘                       └──────────────┘                    └───────┬───────┘
                                                                                   │ raw advisory
                                                                                   ▼
                          ┌───────────────────────────────────────────────────────────────┐
                          │  DECISION ENGINE   debounce (30 s) · critical bypasses debounce │
                          └───────────────────────────┬───────────────────────────────────┘
                                                       │ accepted advisory
                                                       ▼
                          ┌───────────────────────────────────────────┐
                          │  EVENT BUS  (in-process async pub/sub)      │
                          └───────┬───────────────────────┬────────────┘
                                  ▼                       ▼
                        ┌──────────────────┐    ┌──────────────────────┐
                        │  SQLite (store)  │    │  WebSocket broadcast  │ ──▶ dashboard (live)
                        │  events + tel.   │    │  /api/v1/ws           │
                        └──────────────────┘    └──────────────────────┘
```

Every feature follows the same shape: **source → detector → monitor → decision engine → event
bus → {database, WebSocket}**. The browser is the source of real detections; backend monitors
**idle** until live detections POST in.

---

## 4. Backend internal architecture (modular monolith)

One FastAPI process, internally split by feature. Each feature owns its routes, schemas,
service (background monitor), and analyzers.

```
edge/backend/app/
├── main.py                  app entry: lifespan starts every monitor, wires event bus + WS, CORS
├── api/v1/
│   ├── router.py            mounts all feature routers under /api/v1
│   ├── system.py            GET /info, GET /health-style system endpoints
│   ├── events.py            GET /events (advisory history)
│   └── realtime.py          WebSocket /ws (snapshot on connect + live advisories)
├── core/
│   ├── config.py            Pydantic settings (env prefix NEXA_), cached singleton
│   └── logging.py           structured logger factory
├── events/
│   ├── types.py             AdvisoryEvent, FeatureDomain, Severity  ← single source of truth
│   └── __init__.py          EventBus (async pub/sub)
├── decision_engine/
│   └── __init__.py          DecisionEngine: debounce + critical-bypass + publish
├── realtime/
│   └── __init__.py          ConnectionManager: tracks WS clients, broadcasts advisories
├── db/
│   ├── database.py          SQLAlchemy engine/session, init_db()
│   ├── models.py            EventRecord, VehicleTelemetry, Preference
│   └── repository.py        save_event / telemetry / get_preference / set_preference
└── features/
    ├── vehicle_health/      real read-only OBD-II (ELM327) → engine temp, rpm, speed, voltage
    ├── driver_monitoring/   drowsiness (PERCLOS/microsleep/yawns) + distraction (head pose/gaze)
    ├── road_perception/     signs (temporal-confirm), hazard, lane, forward-collision
    ├── predictive_maintenance/  least-squares trend → minutes-to-threshold forecasts
    ├── accident_prediction/ fusion: reads every monitor's .latest → 0–100 crash-risk score
    ├── sos/                 idle→armed→dispatched state machine, auto-arms on crash-class events
    ├── mood/               "My Mood" wake-up audio preference (key/value persisted)
    └── gov_*/              GRSIP government modules (see §9)
```

### Cross-cutting components

| Component | Role |
|-----------|------|
| **Event bus** (`events/__init__.py`) | In-process async pub/sub. Publishers don't know subscribers. Swappable for Redis later. |
| **Decision engine** (`decision_engine/`) | Debounces repeated advisories (30 s per `domain/type`); **critical severity always passes**. |
| **Realtime** (`realtime/`) | Subscribes to the bus, fans advisories to all WebSocket dashboards; drops dead clients. |
| **Repository** (`db/repository.py`) | Only place that touches the DB; stores **metadata only — never frames/biometrics**. |

---

## 5. Frontend architecture (in-browser detection pipeline)

```
frontend/src/
├── app/App.tsx                  NexaSecure AI shell + hash routing (#/ dashboard, #/lab Detection Lab)
├── features/
│   ├── live-dashboard/          Dashboard layout, Alerts feed
│   ├── driver-camera/           camera hero panel
│   ├── driver-status/           DriverStatusCard (drowsiness) + DistractionCard
│   ├── vehicle-health/ + vehicle-maintenance/
│   ├── road-signs/ road-hazard/ lane/ forward-collision/   road perception cards
│   ├── accident-risk/ sos/      fusion ring + SOS controls
│   ├── mood/                    MyMoodCard + audioEngine (Web Audio) + audioStore (IndexedDB)
│   ├── detection-lab/           batch dataset eval: gallery + accuracy/PR/confusion matrix
│   └── _shared/DetectionSource  Live / Upload / Off control embedded in every card
├── platform/                    GRSIP government platform (separate SPA root)
│   ├── PlatformApp.tsx          BrowserRouter, auth provider, 7 module routes
│   ├── auth/                    Login, AuthContext, RequireAuth
│   ├── layout/                  TopNav (7-tab), PlatformLayout, GlobalSearch
│   ├── components/              Charts, DataTable, MapView (Leaflet), StatCard, Timeline…
│   ├── lib/govApi.ts            gov REST client
│   └── pages/
│       ├── home/HomePortal.tsx  Command Center (briefing + module grid + stats bar)
│       ├── prevent/             Lazy-mounts NexaSecure AI app
│       ├── monitor/             Road · Traffic · Infra · Emergency · Environment · Analytics
│       ├── analyze/             Risk · Black Spots · Predictions · Trends · Recommendations
│       ├── respond/             Emergency · Incidents · Complaints · Citizen · Notifications · WorkOrders
│       ├── manage/              City Map · Departments · Fleet · Assets · Users · Analytics
│       └── improve/             Safety Score · Budget · Policy · KPI · Timeline · Reports
└── lib/
    ├── detection/               Source→Detector→Sink pipeline
    │   ├── detectors/           faceDetector, hazardDetector, forwardDetector,
    │   │                        signDetector, signClassifier (GTSRB), objectBase (COCO)
    │   ├── runner.ts            runLive / runVideoFile / runImage
    │   ├── overlay.ts           draws boxes / face mesh / lane lines
    │   └── index.ts             DETECTOR_REGISTRY for the Lab
    ├── api.ts                   thin REST client (relative URLs via Vite proxy)
    ├── ws.ts                    auto-reconnecting WebSocket client (→ /api/v1/ws)
    └── types.ts                 shared TS contracts
```

### Detection models (all run client-side)

| Detector | Engine | Output |
|----------|--------|--------|
| **Driver (face)** | MediaPipe FaceLandmarker | EAR/MAR → drowsiness + head-pose/gaze → distraction |
| **Road hazard** | MediaPipe COCO ObjectDetector | object boxes → area-ratio proximity |
| **Forward collision** | MediaPipe COCO ObjectDetector | lead-vehicle box → pinhole distance / TTC |
| **Traffic signs** | MediaPipe COCO (STOP) + opt-in TF.js GTSRB | sign class + temporal confirmation |
| **Lane keeping** | OpenCV.js (Canny + Hough) | lane lines + lateral offset |

The browser computes numbers, then POSTs them to the backend ingest endpoints. **Raw pixels
never leave the browser.**

---

## 6. Key API surface

### NexaSecure AI (`/api/v1`)

| Area | Endpoints |
|------|-----------|
| System | `GET /info`, `GET /events`, `WS /ws` (full path: `/api/v1/ws`) |
| Vehicle | `GET /vehicle/health`, `GET /vehicle/maintenance`, `GET /vehicle/telemetry/latest`, `POST /vehicle/connection` |
| Driver | `GET /driver/drowsiness`, `GET /driver/distraction`, `POST /driver/ingest` |
| Road | `GET /road/{signs,hazards,lane,forward-collision}`, `POST /road/{signs,hazards,lane,forward-collision}/ingest` |
| Fusion | `GET /fusion/risk` |
| SOS | `GET /sos/status`, `POST /sos/{arm,cancel,reset}` |
| Mood | `GET /mood`, `PUT /mood` |

### GRSIP (`/gov/*`)

| Area | Example endpoints |
|------|-------------------|
| Core | `GET /gov/roads`, `GET /gov/cameras`, `GET /gov/home` |
| Auth | `POST /gov/auth/login` |
| Monitor | `GET /gov/traffic`, `GET /gov/issues`, `GET /gov/cameras` |
| Analyze | `GET /gov/analyze/risk`, `GET /gov/analyze/blackspots`, `GET /gov/analyze/recommendations` |
| Respond | `GET /gov/emergencies`, `GET /gov/complaints`, `GET /gov/workorders` |
| Manage | `GET /gov/manage/departments`, `GET /gov/manage/fleet`, `GET /gov/manage/assets` |
| Improve | `GET /gov/improve/safety-scores`, `GET /gov/improve/budget` |
| Environment | `GET /gov/environment/summary` |
| Search | `GET /gov/search?q=…` |

---

## 7. Architecture principles (the "why")

1. **Edge-first** — local compute is the default; cloud is opt-in and never on the safety path.
2. **Privacy-first** — store events/telemetry metadata, not raw footage; consent gates every cloud flow.
3. **Advisory-only** — alerts the driver; never actuates the vehicle; OBD is strictly read-only.
4. **Modular monolith** — one backend, feature-split internally; promote to services only when needed.
5. **Graceful degradation** — in-vehicle alerts fire even if the dashboard or cloud is offline.
6. **Honest by construction** — no mock/scripted data; cards show empty states until real detections arrive.

---

## 8. Technology stack (summary)

| Layer | Technology |
|-------|-----------|
| Backend | Python · FastAPI · Uvicorn · Pydantic v2 · SQLAlchemy 2 · SQLite |
| Realtime | WebSocket (`/api/v1/ws`) + in-process async event bus |
| Frontend | React 18 · TypeScript · Vite 5 · Tailwind CSS 3 (PWA) |
| In-browser AI | MediaPipe Tasks-Vision · OpenCV.js · TensorFlow.js (opt-in GTSRB) · JSZip (Lab) |
| Sensors | Read-only OBD-II via python-OBD (ELM327, mode-01) |
| Cloud (opt-in) | update-server · fleet-management · sos-relay · analytics |

See **TECHNICAL_DOCUMENT.md** for full module-by-module detail, data contracts, algorithms,
configuration, and run/verify instructions.

---

## 9. GRSIP architecture

GRSIP shares the **same FastAPI process** as NexaSecure AI. It adds a separate `/gov/*` API namespace
and a separate React SPA root at `frontend/src/platform/`.

```
┌──────────────────────────────────────────────────────────────────────┐
│                      SHARED FastAPI BACKEND                           │
│                                                                        │
│  /api/v1/*  ──── NexaSecure AI driver + road monitors                │
│  /gov/*     ──── GRSIP government modules (gov_core, gov_analyze…)   │
│  Shared:  SQLite · event bus · decision engine · WebSocket /api/v1/ws │
└──────────────────────────────────────────────────────────────────────┘
         ▲                              ▲
         │ NexaSecure AI PWA            │ GRSIP Platform SPA
         │ (src/app/ + features/)       │ (src/platform/)
         │ Theme: HUD Teal              │ Theme: Obsidian Amber
         │ Hash routing (#/)            │ Browser routing (/)
```

**GRSIP 7 modules** (each is a lazy-loaded React bundle):

| Module | Route | What it shows |
|--------|-------|---------------|
| Command Center | `/` | Shift briefing, AI Executive Brief, city stats, priority actions |
| Prevent | `/prevent` | Full NexaSecure AI app embedded as-is |
| Monitor | `/monitor/*` | Road issues, camera network, traffic, infrastructure, emergency, weather |
| Analyze | `/analyze/*` | Risk scores (0–100), black spots, AI predictions, trend charts, recommendations |
| Respond | `/respond/*` | Emergency dispatch, incidents, complaints, citizen engagement, work orders |
| Manage | `/manage/*` | 6-layer Chennai map, departments, fleet, assets, user roles |
| Improve | `/improve/*` | Road safety index, budget planning, policy recommendations, KPIs |

**City modelled:** Chennai — 40 corridors, 15 zones, 60 cameras.
**Demo login:** admin / grsip@2026 (seeded by `gov_seed/data.py`).
