# NexaSecure AI + GRSIP — Technical Document

Complete technical reference for both products that share this codebase:
**NexaSecure AI** (in-vehicle driver-assistance) and **GRSIP** (Government Road Safety Intelligence Platform).
Covers stack, modules, data contracts, algorithms, configuration, APIs, persistence, the
in-browser detection pipeline, and how to run/verify both systems.

> See **PROJECT_ARCHITECTURE.md** for the high-level architecture and diagrams.
> _Last updated: 2026-08-07 · Backend tests: 73/73 passing · Frontend: `npm run build` passes._

---

## Table of contents

1. [Technology stack](#1-technology-stack)
2. [Repository layout](#2-repository-layout)
3. [Backend runtime model](#3-backend-runtime-model)
4. [Core contracts: events, severity, domains](#4-core-contracts-events-severity-domains)
5. [Event bus, decision engine, realtime](#5-event-bus-decision-engine-realtime)
6. [Persistence layer](#6-persistence-layer)
7. [NexaSecure AI — feature modules (backend)](#7-nexasecure-ai--feature-modules-backend)
8. [In-browser detection pipeline (frontend)](#8-in-browser-detection-pipeline-frontend)
9. [GRSIP — government platform](#9-grsip--government-platform)
10. [REST + WebSocket API reference](#10-rest--websocket-api-reference)
11. [Configuration (environment variables)](#11-configuration-environment-variables)
12. [Security & privacy posture](#12-security--privacy-posture)
13. [Running the system](#13-running-the-system)
14. [Testing & verification](#14-testing--verification)
15. [Known limitations & backlog](#15-known-limitations--backlog)

---

## 1. Technology stack

### Backend (`edge/backend`)
| Dependency | Version constraint | Purpose |
|------------|--------------------|---------|
| FastAPI | `>=0.110,<1.0` | HTTP + WebSocket framework |
| Uvicorn[standard] | `>=0.29,<1.0` | ASGI server |
| Pydantic | `>=2.6,<3.0` | Data validation / contracts |
| pydantic-settings | `>=2.2,<3.0` | Env-driven configuration |
| SQLAlchemy | `>=2.0,<3.0` | ORM (SQLite) |
| python-jose[cryptography] | `>=3.3,<4.0` | JWT (auth scaffolding) |
| passlib[bcrypt] | `>=1.7,<2.0` | Password hashing |
| pytest / httpx | dev/test | Test suite + FastAPI test client |

**Optional (real OBD), `requirements-obd.txt`:** `obd>=0.7,<0.8` (python-OBD, read-only ELM327;
pulls in pyserial) and `ELM327-emulator>=3.0` (software adapter for dev).

### Frontend (`frontend`)
| Dependency | Version | Purpose |
|------------|---------|---------|
| react / react-dom | `^18.3.1` | UI |
| @mediapipe/tasks-vision | `^0.10.14` | Face landmarks + COCO object detection (in-browser) |
| @tensorflow/tfjs | `^4.22.0` | Opt-in GTSRB multi-class sign classifier (dynamically imported) |
| jszip | `^3.10.1` | Detection Lab dataset/zip handling |
| Vite | `^5.3.4` | Dev server + build (`tsc -b && vite build`) |
| Tailwind CSS | `^3.4.6` | Styling ("HUD Teal" theme for NexaSecure AI; "Obsidian Amber" for GRSIP) |
| TypeScript | `^5.5.3` | Types |

OpenCV.js (lane CV) and the GTSRB model load from CDN/`public/` only when used.

---

## 2. Repository layout

```
nexasecure-ai/
├── edge/
│   ├── backend/            FastAPI app (see §3, §7, §9)
│   │   ├── app/            api/v1, core, db, events, decision_engine, realtime, features/*
│   │   ├── tests/          pytest suite (73 tests)
│   │   ├── requirements.txt
│   │   └── requirements-obd.txt
│   ├── sensors/            hardware interfaces: camera/, obd/ (README + real ELM327 recipe), imu_gps/
│   ├── ai/                 placeholder — all AI/CV now runs in-browser
│   └── security/           placeholder — IDS feature removed (replaced by "My Mood")
├── frontend/               React + TS + Vite + Tailwind PWA
│   ├── src/
│   │   ├── app/            NexaSecure AI: App.tsx + hash routing (#/ dashboard, #/lab)
│   │   ├── features/       NexaSecure AI feature cards (driver, vehicle, road, sos, mood…)
│   │   ├── platform/       GRSIP government platform (PlatformApp.tsx + 7 modules)
│   │   │   ├── auth/       Login, AuthContext, RequireAuth
│   │   │   ├── components/ Shared gov UI (Charts, DataTable, MapView, StatCard…)
│   │   │   ├── layout/     TopNav, PlatformLayout, GlobalSearch, ProfileMenu
│   │   │   ├── lib/        govApi.ts, format.ts, exports.ts
│   │   │   └── pages/      home/ prevent/ monitor/ analyze/ respond/ manage/ improve/
│   │   └── lib/            detection pipeline, api.ts, ws.ts, types.ts
│   └── public/             vendor/ (OpenCV.js), models/gtsrb/ (drop-in GTSRB model)
├── cloud/                  opt-in services: analytics, fleet-management, sos-relay, update-server
├── shared/                 cross-service schemas/contracts
├── infra/                  docker/, ci/
├── docs/                   architecture/overview.md, adr/0001-…, api/
├── datasets/               sample data for the Detection Lab
├── docker-compose.yml
├── RESUME.md               working pickup guide / changelog
├── PROJECT_ARCHITECTURE.md
└── TECHNICAL_DOCUMENT.md   (this file)
```

---

## 3. Backend runtime model

Entry point: `edge/backend/app/main.py`.

On startup, a FastAPI **lifespan** context:
1. `init_db()` — create SQLite tables.
2. `event_bus.subscribe(_persist_event)` — persistence writer subscribes to the bus.
3. `register_realtime()` — WebSocket broadcaster subscribes to the bus.
4. Starts **all feature monitors** (each idles until real detections arrive):
   `vehicle_monitor`, `drowsiness_monitor`, `distraction_monitor`, `sign_monitor`,
   `hazard_monitor`, `lane_monitor`, `forward_monitor`, `maintenance_monitor`, `fusion_monitor`.
5. `sos_service.register()` — SOS auto-arms on crash-class advisories via the bus.

On shutdown, monitors are stopped in reverse order.

**CORS:** allows `http://localhost:5173` / `http://127.0.0.1:5173` (Vite dev). Lock down in prod.

**Router mounting:** every feature contributes an `APIRouter`; all are aggregated in
`api/v1/router.py` and mounted under the `/api/v1` prefix.

Each **monitor** is a long-lived async task holding a `.latest` state object. Browser detectors
POST structured numbers into `/…/ingest`; the monitor processes them, produces an
`AdvisoryEvent` when a condition fires, and submits it to the decision engine. With no live
input, monitors stay in a `warming_up`/idle state (honest empty state — no mock data).

---

## 4. Core contracts: events, severity, domains

Defined once in `app/events/types.py` (single source of truth).

```python
class FeatureDomain(str, Enum):
    DRIVER = "driver"      # drowsiness, distraction
    ROAD = "road"          # lane, collision, hazard, signs
    VEHICLE = "vehicle"    # health, predictive maintenance
    FUSION = "fusion"      # accident prediction
    SOS = "sos"            # emergency
    SECURITY = "security"  # legacy enum member, no longer referenced
    SYSTEM = "system"      # platform-level events

class Severity(str, Enum):
    INFO = "info"; WARNING = "warning"; CRITICAL = "critical"
    # .rank → {info:0, warning:1, critical:2}

class AdvisoryEvent(BaseModel):
    id: str                 # uuid4 hex
    domain: FeatureDomain
    type: str               # machine-readable, e.g. "engine_overheat"
    severity: Severity
    message: str            # human-readable, driver-facing
    data: dict              # structured metadata — NEVER media
    created_at: datetime    # UTC
```

**Safety boundary:** events are *advisories* for the driver — they never command the vehicle.

---

## 5. Event bus, decision engine, realtime

### Event bus — `app/events/__init__.py`
- In-process async pub/sub. Publishers don't know subscribers (decoupling).
- `subscribe(cb)` registers an async callback; `publish(event)` delivers to all subscribers
  concurrently via `asyncio.gather(..., return_exceptions=True)`.
- A failing subscriber is logged but **never blocks the others** — safety advisories keep flowing.
- Designed to be swapped for Redis pub/sub later without changing publishers.

### Decision engine — `app/decision_engine/__init__.py`
- `DecisionEngine.submit(event) -> bool`: applies **debounce** then publishes.
- **Debounce:** per `(domain, type)` cool-down of **30 s** for non-critical advisories — prevents
  spamming the same warning every poll cycle.
- **Critical bypass:** `Severity.CRITICAL` advisories always pass immediately (never debounced).
- Accepted advisories are published to the shared event bus (→ DB + WebSocket).

### Realtime — `app/realtime/__init__.py`
- `ConnectionManager` tracks the set of connected dashboard WebSockets (async-locked).
- Subscribes to the bus; on each advisory, broadcasts
  `{"kind": "advisory", "event": <event.model_dump(mode="json")>}` to all clients.
- A send failure simply **drops that client** — a flaky phone link never breaks the broadcast.
- Mounted at **`/api/v1/ws`** (under the versioned API prefix). On connect, a `snapshot`
  message carries recent history; thereafter live `advisory` messages stream.

---

## 6. Persistence layer

SQLAlchemy 2.0 ORM over SQLite (`sqlite:///./nexasecure.sqlite3` by default). Models in
`app/db/models.py`; all DB access goes through `app/db/repository.py`.

| Table | Model | Columns |
|-------|-------|---------|
| `events` | `EventRecord` | `id` (PK), `domain`, `type`, `severity`, `message`, `data` (JSON), `created_at` — all indexed for history queries |
| `vehicle_telemetry` | `VehicleTelemetry` | `id` (PK), `created_at`, `engine_temp_c`, `rpm`, `speed_kph`, `battery_voltage`, **`coolant_pct` (nullable)**, **`oil_pressure_kpa` (nullable)** |
| `preferences` | `Preference` | `key` (PK), `value` (JSON), `updated_at` — small key/value store (e.g. My Mood selection) |

**Privacy invariant:** no raw frames or biometric images are ever stored — only structured
metadata. `coolant_pct` / `oil_pressure_kpa` are **not standard OBD-II PIDs**, so they are `null`
when data comes from a real serial adapter (no fabrication).

> Clearing stale state: stop backend → delete `edge/backend/nexasecure.sqlite3` → restart
> (monitors also hold in-memory `.latest`, so a restart is required, not just a DB delete).

---

## 7. NexaSecure AI — feature modules (backend)

Each lives under `app/features/<name>/` with `routes.py` (+ prefix), `service.py` (monitor),
`schemas.py`, and pure analyzer modules. Router prefixes:

| Feature | Prefix | Key endpoints |
|---------|--------|---------------|
| vehicle_health | `/vehicle` | `GET /health`, `GET /telemetry/latest`, `POST /connection` |
| predictive_maintenance | `/vehicle` | `GET /maintenance` |
| driver_monitoring | `/driver` | `GET /drowsiness`, `GET /distraction`, `POST /ingest` |
| road_perception | `/road` | `GET /{signs,hazards,lane,forward-collision}`, `POST /…/ingest` |
| accident_prediction | `/fusion` | `GET /risk` |
| sos | `/sos` | `GET /status`, `POST /{arm,cancel,reset}` |
| mood | `/mood` | `GET /`, `PUT /` |

### 7.1 Vehicle Health
- Real **read-only OBD-II** via `serial_source.py` (`SerialObdSource`) using python-OBD's
  non-blocking `obd.Async`. Reads 4 standard PIDs → `engine_temp` (coolant temp), `rpm`, `speed`,
  `battery_voltage` (+ `ATRV` voltage). **Never writes the CAN bus.**
- `oil_pressure` and coolant **level** are not standard PIDs → reported `null`.
- Connect via `POST /vehicle/connection {"mode":"serial"}` → **409** if python-OBD not installed,
  **503** if no adapter responds. Boot tolerates a missing adapter (stays disconnected).
- Default `obd_source = "none"` → shows real engine data **only when an adapter is connected**.

### 7.2 Driver Monitoring (drowsiness + distraction)
- Real detection is **in-browser** (MediaPipe FaceLandmarker). The browser computes EAR/MAR and
  head-pose/gaze, then POSTs numbers to `POST /driver/ingest`.
- **Drowsiness** (`analyzer.py`): temporal analysis → PERCLOS, microsleep, yawns/min →
  levels `alert / drowsy / microsleep / no_face`. Edge-triggered advisories.
- **Distraction** (`distraction.py`, `geometry.py`): "eyes off the road" from yaw/pitch + gaze →
  `attentive / distracted / eyes_off_road / no_face`.
- Raw video stays in the browser; only derived numbers are sent.

### 7.3 Road Perception (signs / hazard / lane / forward-collision)
- All fed by in-browser detectors POSTing to `/road/*/ingest`; monitors in `monitors.py`,
  analyzers `hazard.py` / `lane.py` / `collision.py`, sign recognizer `recognizer.py`.
- **Signs:** temporal-confirmation recognizer; STOP via MediaPipe COCO, multi-class via opt-in GTSRB.
- **Hazard:** object area-ratio proximity → `clear / hazard / imminent`.
- **Lane:** OpenCV.js Canny+Hough → lateral offset → `centered / drifting / departure / no_lane`.
- **Forward collision:** pinhole distance / TTC → `clear / tailgating / warning`.

### 7.4 Predictive Maintenance
- `trends.py`: pure least-squares trend over recent telemetry (window = `maintenance_window`,
  default 60 readings) → projects minutes-to-threshold per metric (engine temp, battery, oil,
  coolant). Raises an edge-triggered forecast when a metric newly trends toward a limit within a
  30-min horizon (**CRITICAL ≤5 min, WARNING ≤15 min**).
- Honest by construction: no OBD feed → `insufficient_data`, no forecasts.

### 7.5 Accident Prediction (fusion)
- `fusion.py`: pure, table-driven `score_risk(levels, warn, critical)`. Reads every monitor's
  `.latest` level and sums **`RISK_POINTS`**, capped at 100:

  | Source | Level → points |
  |--------|----------------|
  | drowsiness | drowsy 25 · microsleep 45 · no_face 10 |
  | distraction | distracted 20 · eyes_off_road 40 · no_face 5 |
  | forward_collision | tailgating 20 · warning 45 |
  | hazard | hazard 20 · imminent 40 |
  | lane | drifting 10 · departure 25 |
  | vehicle | warning 15 · critical 35 |

- Bands: `score ≥ critical (75)` → **high**, `≥ warn (50)` → **elevated**, else **low**.
  Emits band-change advisories. Returns ranked contributors (>0, highest first). `GET /fusion/risk`.

### 7.6 SOS
- State machine `idle → armed → dispatched`, cancelable countdown (`sos_countdown_seconds=15`).
- **Auto-arms** on `accident_risk_high` / `collision_warning` advisories via the event bus.
- `POST /sos/{arm,cancel,reset}`. **Dispatch is advisory-only** — records + surfaces a CRITICAL
  advisory; real eCall/SMS + GPS is a deployment concern (labeled on the card).

### 7.7 My Mood (wake-up audio)
- Replaced the former "Security & Privacy" feature. `routes.py` → `GET/PUT /api/v1/mood`
  persisting `{selected, uploaded_name, volume}` via the `Preference` key/value model.
- Frontend (`features/mood/`): **Web Audio synthesis** of 3 presets (no asset files, offline):
  `default-alarm` (siren), `music-1` (arpeggio), `music-2` (pentatonic); `uploaded` plays a user
  MP3/WAV. Uploaded blob persists in **IndexedDB** (stays in-browser; backend stores only the
  selection + filename). `MyMoodCard` polls drowsiness (1 s) and auto-plays when
  `live && status ∈ {drowsy, microsleep}`, auto-stops when `alert`; manual Stop suppresses
  re-trigger until attentive again.

---

## 8. In-browser detection pipeline (frontend)

`frontend/src/lib/detection/` — a **Source → Detector → Sink** abstraction.

- **Detectors** (`detectors/`): `createFaceDetector` (MediaPipe FaceLandmarker),
  `createHazardDetector` / `createForwardDetector` (MediaPipe COCO ObjectDetector via
  `objectBase.ts`), `createSignDetector` (COCO STOP) + `createGtsrbClassifier` (opt-in TF.js),
  lane CV via OpenCV.js (`opencvLoader.ts`, lazy-loaded).
- **Runner** (`runner.ts`): `runLive` / `runVideoFile` / `runImage`.
- **Overlay** (`overlay.ts`): draws boxes / face mesh / lane lines on a canvas + FPS.
- **Registry** (`index.ts`): `DETECTOR_REGISTRY` powers the Detection Lab.

**Shared UI:** `features/_shared/DetectionSource.tsx` (Live / Upload / Off + overlay + FPS) is
embedded in every card. A `LiveDot` shows live/off.

**Detection Lab** (`features/detection-lab/`, route `#/lab`): upload a folder/zip/images, run a
real detector over all, see a gallery + accuracy / precision-recall / **confusion matrix** when
images are labeled by subfolder (GTSRB/Kaggle layout). No in-browser training.

**Client transport:** `lib/api.ts` (relative URLs via the Vite proxy), `lib/ws.ts`
(auto-reconnecting WebSocket → `/api/v1/ws`, capped exponential backoff to 15 s,
`wss` when page is HTTPS).

**GTSRB model:** drop `model.json` + shards into `frontend/public/models/gtsrb/` to enable
multi-class signs; STOP works without it.

---

## 9. GRSIP — Government Platform

GRSIP is the second product in this repo — a government command-centre on top of the same FastAPI backend. It has its own React SPA root (`frontend/src/platform/`), its own Tailwind theme (**Obsidian Amber**: graphite `#0A0A0C/#0F0F13`, amber accent `#F5A623`, emerald AI accent `#34D399`), and a separate `/gov/*` API namespace.

### 9.1 Frontend structure

```
frontend/src/platform/
├── PlatformApp.tsx        root SPA (BrowserRouter, auth, 7 routes)
├── auth/                  Login, AuthContext, RequireAuth (JWT stored in memory)
├── layout/                TopNav (7-tab nav), PlatformLayout, GlobalSearch, ProfileMenu, Notifications
├── components/            Shared gov UI: Charts (recharts), DataTable, MapView (Leaflet),
│                          StatCard, PageHeader, DetailDrawer, Timeline, MonitorCamera…
├── hooks/usePolling.ts    generic auto-polling hook
├── lib/govApi.ts          gov REST client (relative URLs via Vite /api proxy)
└── pages/
    ├── home/HomePortal.tsx          Command Center briefing + module grid
    ├── prevent/PreventShell.tsx     lazy-mounts full NexaSecure AI app
    ├── monitor/MonitorModule.tsx    road/traffic/infra/emergency/environment/analytics
    ├── analyze/AnalyzeModule.tsx    risk/blackspots/predictions/trends/recommendations/reports
    ├── respond/RespondModule.tsx    emergency/incidents/complaints/citizen/notifications/workorders
    ├── manage/ManageModule.tsx      city-map/departments/fleet/assets/users/analytics
    └── improve/ImproveModule.tsx    safety-score/budget/policy/performance/timeline/kpi
```

### 9.2 The 7 modules

| Module | Route | Purpose | Key sub-pages |
|--------|-------|---------|---------------|
| **Command Center** | `/` | Shift briefing, city-wide risk, live stats bar, priority action queue | AI Executive Brief, module cards, Priority Action Center |
| **Prevent** | `/prevent` | Embeds full NexaSecure AI driver assistant | (lazy-loads `src/app/App`) |
| **Monitor** | `/monitor/*` | Live road intelligence — cameras, GIS, detection | Road · Traffic · Infrastructure · Emergency · Environment · Analytics |
| **Analyze** | `/analyze/*` | AI decision engine — risk, black spots, forecasts | Risk Assessment · Black Spots · AI Predictions · Trends · Recommendations · Reports |
| **Respond** | `/respond/*` | Emergency operations — dispatch, complaints, work orders | Emergency Response · Incidents · Complaints · Citizen Engagement · Notifications · Work Orders |
| **Manage** | `/manage/*` | Government operations — fleet, assets, access | Live City Dashboard (6-layer map) · Departments · Fleet · Assets · Users · Analytics |
| **Improve** | `/improve/*` | Continuous improvement — scores, budget, policy | Road Safety Index · Budget · Policy · KPI Dashboard · Timeline · KPI Reports |

### 9.3 Backend gov features (`app/features/gov_*`)

| Module | Prefix | Purpose |
|--------|--------|---------|
| `gov_core` | `/gov` | Roads, cameras, assets (master data) |
| `gov_auth` | `/gov/auth` | Login, JWT issue; seeded users in `gov_seed/` |
| `gov_monitor` | `/gov` | Traffic snapshots, issues, road monitoring data |
| `gov_analyze` | `/gov/analyze` | Risk scores, black-spot analysis, AI recommendations, trend data |
| `gov_respond` | `/gov` | Emergencies, incidents, complaints, work orders, notifications |
| `gov_manage` | `/gov/manage` | Departments, fleet vehicles, assets, user management |
| `gov_improve` | `/gov/improve` | Safety scores, budget planning, policy insights, KPIs |
| `gov_environment` | `/gov/environment` | Open-Meteo live weather (Chennai), road weather scores, flood alerts |
| `gov_assistant` | `/gov/assistant` | Floating AI chat (Knowledge Hub) |
| `gov_search` | `/gov/search` | Global search across roads, complaints, assets |
| `gov_seed` | — | Seeds demo data + admin login; `data.py` defines all fixtures |

Demo login: **admin / grsip@2026**. City: **Chennai** — 40 roads, 60 cameras, 15 zones.

### 9.4 Key GRSIP gotchas

- **Recharts `ref` field** — never name a recharts chart-data field `ref`. Recharts spreads data objects onto React elements; a `ref` key becomes a string ref and React throws a blank crash. Renamed to `refNo` in `MonitorModule.tsx` (2026-08-06).
- **MapView** uses Leaflet — `ref` fields in map-layer data objects are safe (they go to Leaflet, not React/recharts).
- **Re-theme trick** — `tailwind.config.js` maps the entire `blue` Tailwind ramp to amber so all existing `text-blue-400` etc. utilities render amber without touching TSX. Use this for future re-themes.

---

## 10. REST + WebSocket API reference

Base path: **`/api/v1`**. Interactive docs at `http://localhost:8000/docs`.

| Method | Path | Description |
|--------|------|-------------|
| GET | `/info` | Service/version info |
| GET | `/events?limit=N` | Recent advisory history |
| WS | `/ws` _(i.e. `/api/v1/ws`)_ | Live feed: `snapshot` on connect, then `advisory` messages |
| GET | `/vehicle/health` | Current vehicle health state |
| GET | `/vehicle/telemetry/latest` | Latest telemetry sample |
| GET | `/vehicle/maintenance` | Predictive-maintenance forecasts |
| POST | `/vehicle/connection` | `{ "mode": "none" \| "serial" }` connect/disconnect OBD |
| GET | `/driver/drowsiness` | Drowsiness state |
| GET | `/driver/distraction` | Distraction state |
| POST | `/driver/ingest` | Push one frame's signals (drowsiness + distraction) |
| GET | `/road/signs` | Recognized traffic signs |
| GET | `/road/hazards` | Road hazard state |
| GET | `/road/lane` | Lane-keeping state |
| GET | `/road/forward-collision` | Forward-collision state |
| POST | `/road/signs/ingest` | Push detected signs |
| POST | `/road/hazards/ingest` | Push hazard detections |
| POST | `/road/lane/ingest` | Push lane estimates |
| POST | `/road/forward-collision/ingest` | Push lead-vehicle estimates |
| GET | `/fusion/risk` | Fused 0–100 crash-risk score + contributors |
| GET | `/sos/status` | SOS state machine status |
| POST | `/sos/arm` | Arm SOS (`{ "reason": "…" }`) |
| POST | `/sos/cancel` | Cancel the countdown |
| POST | `/sos/reset` | Reset to idle |
| GET | `/mood` | Get wake-up audio preference |
| PUT | `/mood` | Set `{ selected, uploaded_name, volume }` |

WebSocket message shapes:
```jsonc
{ "kind": "snapshot", "events": [ /* AdvisoryEvent[] */ ] }   // on connect
{ "kind": "advisory", "event": { /* AdvisoryEvent */ } }      // live
```

---

## 11. Configuration (environment variables)

All settings read from env (prefix **`NEXA_`**) or a local `.env`; see `.env.example`.
Defined in `app/core/config.py` (cached singleton via `get_settings()`).

| Setting | Env var | Default | Notes |
|---------|---------|---------|-------|
| Environment | `NEXA_ENV` | `development` | `is_production` when `production` |
| API host/port | `NEXA_API_HOST` / `NEXA_API_PORT` | `0.0.0.0` / `8000` | |
| Log level | `NEXA_LOG_LEVEL` | `INFO` | |
| JWT secret | `NEXA_JWT_SECRET` | `dev-only-change-me` | **replace in prod** |
| JWT expiry | `NEXA_JWT_EXPIRE_MINUTES` | `60` | |
| Database URL | `NEXA_DATABASE_URL` | `sqlite:///./nexasecure.sqlite3` | |
| OBD source | `NEXA_OBD_SOURCE` | `none` | `none` \| `serial` |
| OBD poll | `NEXA_OBD_POLL_SECONDS` | `2.0` | |
| OBD port | `NEXA_OBD_SERIAL_PORT` | `auto` | `COM3` / `/dev/ttyUSB0` / `socket://…` |
| OBD baudrate | `NEXA_OBD_BAUDRATE` | `None` | auto-detect; required over socket (e.g. 38400) |
| OBD timeout | `NEXA_OBD_CONNECT_TIMEOUT` | `30.0` | |
| Driver cam source | `NEXA_DRIVER_CAM_SOURCE` | `none` | `none` \| `webcam` (headless dev) |
| Driver FPS | `NEXA_DRIVER_FPS` | `5.0` | |
| Sign source / FPS | `NEXA_SIGN_SOURCE` / `NEXA_SIGN_FPS` | `none` / `4.0` | |
| Road source / FPS | `NEXA_ROAD_SOURCE` / `NEXA_ROAD_FPS` | `none` / `5.0` | |
| Maintenance interval/window | `NEXA_MAINTENANCE_INTERVAL_SECONDS` / `…_WINDOW` | `5.0` / `60` | |
| Fusion interval | `NEXA_FUSION_INTERVAL_SECONDS` | `1.0` | |
| Fusion warn/critical | `NEXA_FUSION_RISK_WARN` / `…_CRITICAL` | `50` / `75` | |
| SOS countdown | `NEXA_SOS_COUNTDOWN_SECONDS` | `15` | |
| Cloud sync | `NEXA_CLOUD_SYNC` | `false` | privacy: off by default |
| Store incident clips | `NEXA_STORE_INCIDENT_CLIPS` | `false` | privacy: off by default |
| Anonymized analytics | `NEXA_ANONYMIZED_ANALYTICS` | `false` | privacy: off by default |

---

## 12. Security & privacy posture

- **Read-only vehicle access** — OBD driver issues only mode-01 reads + `ATRV`; never writes CAN.
- **Raw media stays in-browser** — detection runs client-side; only structured numbers are POSTed
  and only metadata is stored. No frames/biometrics in the DB.
- **Privacy defaults off** — cloud sync, incident-clip storage, and analytics all default `false`.
- **Advisory-only** — the system never actuates the vehicle.
- **Graceful degradation** — in-vehicle alerts fire even if dashboard/cloud is offline; a dropped
  WebSocket client never affects others.
- **Auth scaffolding present** — JWT deps included; default secret is `dev-only-change-me` and
  **must** be replaced in production (real auth is on the backlog).

---

## 13. Running the system

**Terminal 1 — backend** (docs at `http://localhost:8000/docs`):
```bash
cd /c/Users/leoak/OneDrive/Apps/projects/nexasecure-ai/edge/backend
source .venv/Scripts/activate
uvicorn app.main:app --reload --port 8000
```

**Terminal 2 — frontend** (`http://localhost:5173`):
```bash
cd /c/Users/leoak/OneDrive/Apps/projects/nexasecure-ai/frontend
npm run dev
```

Use **`localhost`** for the camera (secure-context requirement; LAN/phone needs HTTPS — a
deployment-phase task). On a card, click **● Live** (allow camera) or **Upload** a photo/clip.

**Optional — real OBD data** (no car needed; software emulator):
```bash
cd /c/Users/leoak/OneDrive/Apps/projects/nexasecure-ai/edge/backend && source .venv/Scripts/activate
pip install -r requirements-obd.txt
sleep 100000 | python -m elm -n 35000          # software ELM327 on TCP :35000
# start backend pointed at it:
export NEXA_OBD_SOURCE=serial NEXA_OBD_SERIAL_PORT=socket://localhost:35000 NEXA_OBD_BAUDRATE=38400
uvicorn app.main:app --reload --port 8000
# then POST /vehicle/connection {"mode":"serial"} (or click "Connect Real OBD")
```
Full recipe + gotchas: `edge/sensors/obd/README.md`.

---

## 14. Testing & verification

```bash
# Backend tests — expect 73 passed
cd /c/Users/leoak/OneDrive/Apps/projects/nexasecure-ai/edge/backend && source .venv/Scripts/activate && python -m pytest -q

# Frontend type-check + production build
cd /c/Users/leoak/OneDrive/Apps/projects/nexasecure-ai/frontend && npm run build
```

Pure analyzers (fusion scoring, PM trends, lane/hazard/collision geometry, drowsiness analyzer)
are unit-tested without running monitors — table-driven and deterministic by design.

---

## 15. Known limitations & backlog

**Make remaining features fully real:**
- Real OBD path ✅ (proven live via ELM327 emulator over TCP).
- Road CV detectors (hazard/lane/forward-collision) and multi-class GTSRB signs are wired but
  benefit from further real-world tuning.

**Platform hardening:**
- **HTTPS/TLS** (camera on LAN/phone needs a secure context).
- **Real auth** (replace `dev-only-change-me`).
- **GPS/location** for SOS/accident/hazards (SOS dispatch is advisory-only until then).
- Cloud sync / incident storage (off by design).

**Polish:**
- Phone/hand distraction needs a second MediaPipe model (HandLandmarker).
- Vehicle Health *critical* advisories still bypass debounce (fire every poll during sustained
  overheat) — apply the edge-triggered pattern from `driver_monitoring/service.py`.
- Bluetooth/Wi-Fi OBD (serial/USB only today).

> The legacy `FeatureDomain.SECURITY` enum member remains for backward compatibility but is no
> longer referenced (the IDS feature was replaced by "My Mood").
