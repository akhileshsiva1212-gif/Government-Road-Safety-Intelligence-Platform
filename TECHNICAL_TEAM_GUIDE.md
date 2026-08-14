# Technical Team Guide
## NexaSecure AI + GRSIP — How Everything Was Built

**For team members who need to explain the technical implementation to a jury.**
No raw code — but every architecture decision, library choice, algorithm, and design pattern explained clearly.

---

## System Architecture Overview

The entire project is built as a **three-tier system**:

```
[Browser / In-vehicle device]  ←→  [Local FastAPI Backend]  ←→  [Cloud (opt-in only)]
```

- **Tier 1 — Browser:** All AI models run here. React PWA. Raw video never leaves.
- **Tier 2 — Backend:** FastAPI Python server. Receives only numbers (not video). Stores events, makes decisions, broadcasts live updates via WebSocket.
- **Tier 3 — Cloud:** Optional. Only for fleet management and SOS relay. Never required for safety features.

The two products share **one FastAPI backend process** but have separate frontend roots:
- `src/app/` → NexaSecure AI (hash-routed PWA, HUD Teal theme)
- `src/platform/` → GRSIP government platform (browser-routed SPA, Obsidian Amber theme)

---

## Core Backend Design Patterns

Before explaining individual features, here are the patterns used everywhere:

### Modular Monolith
One FastAPI process, internally split by feature. Each feature lives in its own folder under `app/features/` with its own routes, schemas, service (monitor), and analyzer. This makes features easy to understand and test independently without the complexity of microservices.

### Feature Monitor Pattern
Every feature runs as a long-lived background task (async loop). It holds the latest state in memory (`.latest`). When the browser sends real detection data via a POST request, the monitor processes it, runs the analyzer, and potentially fires an advisory. When no data is coming in, the monitor stays idle and reports an honest "warming up" state.

### Event Bus
An in-process async publish/subscribe system. When a feature fires an advisory (e.g., "driver is drowsy"), it publishes to the event bus. Other features that need to react (like SOS auto-arming on high crash risk) subscribe to the bus. Publishers and subscribers don't know about each other — fully decoupled.

### Decision Engine
Sits between feature monitors and the event bus. Every advisory passes through the decision engine, which applies a **30-second debounce** — so the same warning doesn't fire every second during a sustained event. **Critical-severity advisories bypass the debounce entirely** and always fire immediately.

### Repository Pattern
All database access goes through a single repository layer. No feature talks to SQLite directly — it calls `repository.save_event()`, `repository.get_telemetry()`, etc. This keeps the database logic in one place and makes testing easier.

### WebSocket Broadcaster
Subscribes to the event bus. Every advisory that passes the decision engine gets broadcast in real time to all connected browser dashboards via WebSocket at `/api/v1/ws`. On connect, the browser receives a snapshot of recent history first, then live events stream in.

---

## Part A — NexaSecure AI: Technical Deep-Dive Per Feature

---

### Feature 1 — Driver Drowsiness Detection

**Frontend (browser-side):**
The driver's face is captured by the webcam. We load Google's **MediaPipe FaceLandmarker** model as a WebAssembly (WASM) binary — it runs entirely inside the browser tab, never needing the internet after the first load. This model tracks **478 facial landmarks** (precise points on the face: corners of eyes, eyelids, lips, chin, nose).

From those 478 points we compute two geometry metrics every frame:
- **EAR (Eye Aspect Ratio)** — the ratio of the vertical distance between the eyelids to the horizontal eye width. When eyes are fully open, EAR ≈ 0.35. When closed, EAR ≈ 0.15. We average both eyes.
- **MAR (Mouth Aspect Ratio)** — same idea for the mouth, used to detect yawning.

Only these two numbers (EAR and MAR) are sent to the backend — not the video frame, not the face image, just the numbers.

**Backend (analyzer):**
The `DrowsinessAnalyzer` runs a **temporal analysis** — it doesn't judge a single frame, it looks at a rolling window of recent frames:
- **PERCLOS** — the percentage of time in the last N seconds that the eyes were below the EAR threshold. Above 30% PERCLOS = drowsy.
- **Microsleep detection** — if EAR stays below threshold for more than 0.5 seconds continuously, it flags microsleep (eyes shut while driving).
- **Yawn rate** — counts yawns per minute using MAR crossing the threshold.

The system uses **edge-triggered alerting**: an advisory fires once when the driver transitions from alert to drowsy — not every frame. This prevents alert spam.

**The card (frontend UI):**
Shows a live status ring (Alertness Ring) with colour states: green (Alert), amber (Drowsy), red (Microsleep). Displays live EAR value and yawn rate. Has a **Live / Upload / Off** toggle powered by the shared `DetectionSource` component.

**Why this algorithm:** EAR/MAR geometry is fast (runs at 10–15 FPS in the browser), accurate for drowsiness, and requires no GPU. It is the industry-standard approach used in real ADAS (Advanced Driver Assistance Systems).

---

### Feature 2 — Driver Distraction Detection

**Frontend:**
Uses the same MediaPipe FaceLandmarker session already running for drowsiness — no second camera or model needed. From the 478 landmarks we extract additional geometry:
- **Head Yaw** (left-right rotation) — computed from the ratio of left-eye-to-nose-tip distance vs right-eye-to-nose-tip distance. When facing forward these are equal; when turned left, the left ratio shrinks.
- **Head Pitch** (up-down rotation) — computed from the ratio of nose-to-chin distance vs nose-to-forehead distance.
- **Gaze Offset** — the position of the iris landmarks (landmark indices 468–472 from the 478-point model) relative to the eye corners. MediaPipe's 478-point model includes iris tracking, which most face models don't have.

All three values are computed in `faceMesh.ts` in the browser and bundled with the EAR/MAR values in the same POST to `/api/v1/driver/ingest`.

**Backend:**
`DistractionAnalyzer` in `distraction.py` runs:
- **Off-road window fraction** — what percentage of the last N seconds had the driver's head/gaze pointed away from forward centre.
- **Continuous look-away seconds** — how long has the driver been continuously looking away right now.

**Levels:** Attentive → Distracted → Eyes Off Road → No Face. The "No Face" level does not trigger an advisory (the Drowsiness monitor handles that case to avoid double-firing).

**The card:**
`DistractionCard` shows the current attention level, a live direction chip (◀ Left / ▶ Right / ▲ Up / ▼ Down), and the off-road percentage over the last window.

---

### Feature 3 — Traffic Sign Recognition

**Frontend:**
A second MediaPipe model is loaded for the road-facing camera: **ObjectDetector** running the **EfficientDet-Lite COCO** model. COCO is a 90-class object detector. One of its 90 classes is "stop sign" — so STOP detection is fully real and runs at ~5–8 FPS in the browser.

For other sign classes (speed limits, yield, school zone), we built a pipeline for an optional **GTSRB classifier** — a TensorFlow.js model that classifies 43 German traffic sign classes. The model file is not bundled (it's large — ~30MB) but can be dropped into `frontend/public/models/gtsrb/` and the system auto-enables it.

**Backend:**
`TrafficSignRecognizer` implements **temporal confirmation**: a sign must appear in consecutive frames (configurable `confirm_frames`) before it is confirmed. This prevents false positives from a sign briefly appearing at the edge of the frame. Once confirmed, a `_confirmed_keys` set ensures it fires an advisory only once — not every frame it stays visible. The `active_speed_limit` persists until a new speed limit sign is confirmed.

**The card:**
`TrafficSignCard` shows a speed-limit roundel (circular sign display) and a horizontal chip strip of recently confirmed signs with their icons. Has a **Scan Road** button to switch to the rear/road camera.

---

### Feature 4 — Vehicle Health Monitoring

**Backend:**
`SerialObdSource` in `serial_source.py` connects to an **ELM327 OBD-II adapter** (the same type mechanics plug into cars for diagnostics) using the **python-OBD** library in non-blocking async mode.

The system reads four **standard mode-01 PIDs** (Parameter IDs):
- PID 0x05 → Engine Coolant Temperature (mapped to `engine_temp_c`)
- PID 0x0C → Engine RPM
- PID 0x0D → Vehicle Speed
- ATRV → Battery voltage (direct ELM327 command)

**Oil pressure and coolant level are NOT standard OBD-II PIDs** — they are manufacturer-specific. We deliberately report them as `null` instead of fabricating numbers. The database schema marks these columns as nullable, and the analyzer skips `None` values gracefully.

**Connection modes:**
- `none` — disconnected, shows honest "Not Connected" state
- `serial` — real ELM327 over USB/serial or TCP socket

`POST /api/v1/vehicle/connection {"mode": "serial"}` triggers the connection. Returns 409 if python-OBD is not installed, 503 if no adapter responds. The backend starts fine with no adapter — it just stays in the disconnected state.

**The card:**
`VehicleHealthCard` shows gauges for each metric, a live trend sparkline (mini line chart of last N readings), and Connect/Disconnect buttons. All gauges are hidden until a real connection is established.

---

### Feature 5 — Predictive Maintenance

**Backend — algorithm:**
`trends.py` implements **Ordinary Least Squares (OLS) linear regression** over a rolling window of recent telemetry readings (default: last 60 readings = 2 minutes at 2s poll rate).

For each metric (engine temp, battery voltage, oil pressure, coolant), it:
1. Fits a line through the last N readings (time vs. value).
2. Extrapolates forward: at what time will the line cross the danger threshold?
3. Converts to minutes-from-now.

If the trend is flat or improving (slope ≤ 0), it reports "stable" — no forecast. If it's worsening:
- Minutes-to-threshold ≤ 5 → **CRITICAL** advisory
- Minutes-to-threshold ≤ 15 → **WARNING** advisory
- Otherwise → **INFO** forecast shown on card

These are **edge-triggered**: only fires once when a metric newly enters the forecast horizon. If it was already at WARNING and the time shrinks, it doesn't re-fire until it transitions to CRITICAL.

**Why OLS:** Simple, fast, deterministic (same input = same output, easy to unit-test), no training required, works with just 60 data points.

**The card:**
`VehicleMaintenanceCard` shows honest empty state ("Insufficient data") when the OBD is disconnected. When connected, shows colour-coded forecast rows with an ETA pill for each metric.

---

### Feature 6 — Road Hazard Detection

**Frontend:**
The road camera runs through the same **MediaPipe ObjectDetector (COCO)** used for traffic signs, but with a different processing pipeline. For each detected object:
- **Area ratio** = bounding box area / total frame area. A large ratio means the object is close.
- **In-path check** = is the bounding box centre horizontally within the vehicle's expected lane (centre third of the frame)?

These numbers are packaged and POSTed to `/api/v1/road/hazards/ingest`.

**Backend:**
`HazardAnalyzer` takes the area ratio and in-path flag and classifies:
- `clear` → no significant objects
- `hazard` → object detected, area ratio above threshold
- `imminent` → object in-path and area ratio above critical threshold

**The card:**
`RoadHazardCard` shows a hazard glyph (icon changes by severity), a proximity bar (visual fill proportional to area ratio), and an in-path count.

---

### Feature 7 — Lane Keeping

**Frontend:**
Uses **OpenCV.js** — a WebAssembly build of the OpenCV computer vision library. It's lazy-loaded from a CDN only when the lane card is activated (it's ~8MB, so loading it upfront would slow the initial page load).

Pipeline for each frame:
1. **Grayscale** conversion of the road camera frame.
2. **Gaussian blur** to reduce noise.
3. **Canny edge detection** — finds edges (sharp brightness transitions = road markings).
4. **Region of Interest mask** — crops to the lower trapezoid of the frame (the road ahead, ignoring sky/trees).
5. **Hough Line Transform** — finds straight lines in the edge-detected image. Groups lines into left-lane and right-lane by their slope (negative slope = left, positive = right).
6. **Lateral offset** — calculates how far the midpoint between detected lane lines is from the frame centre. Positive = drifting right, negative = drifting left.

Only the offset value and detected-lines confidence are POSTed to the backend.

**The card:**
`LaneCard` shows a live top-down lane diagram with an animated car marker that moves left/right based on the offset value. Has a manual ◄ ► turn-signal toggle so intentional lane changes don't trigger warnings.

---

### Feature 8 — Forward Collision Warning

**Frontend:**
Same COCO ObjectDetector as hazard detection, but post-processed differently. For the closest detected vehicle ahead:
- **Pinhole camera model** — given the known average height of a car (~1.5m) and the detected bounding box height in pixels, calculate the distance using: `distance = (real_height × focal_length) / pixel_height`. Focal length is estimated from the camera's field-of-view.
- **Time To Collision (TTC)** — `TTC = distance / relative_speed`. Relative speed is estimated from the rate of change of the bounding box area between frames.

**Backend:**
`CollisionAnalyzer` classifies:
- `clear` → TTC > 4 seconds
- `tailgating` → TTC 2–4 seconds
- `warning` → TTC < 2 seconds → CRITICAL advisory, bypasses debounce

**The card:**
`ForwardCollisionCard` shows a large TTC hero readout (the most prominent number on the card), distance estimate, and headway status. When TTC < 2s the card pulses red.

---

### Feature 9 — Accident Prediction (Fusion Score)

**Backend — the fusion algorithm:**
`fusion.py` implements a **table-driven weighted scoring system**. Every second, it reads the `.latest` state from every other monitor and looks up a points value in the `RISK_POINTS` table:

| Monitor | State | Points |
|---------|-------|--------|
| Drowsiness | drowsy | 25 |
| Drowsiness | microsleep | 45 |
| Distraction | eyes_off_road | 40 |
| Forward collision | warning | 45 |
| Hazard | imminent | 40 |
| Lane | departure | 25 |
| Vehicle | critical | 35 |

Total is capped at 100. Score ≥ 75 = High risk, ≥ 50 = Elevated, < 50 = Low.

**Why table-driven:** Deterministic, fully explainable (the jury can see exactly why the score is what it is), no black-box ML needed for this layer. Each contributor's points contribution is also returned, enabling a ranked "top risk factors" list.

**Advisory system:** Only fires when the **band changes** (Low→Elevated, Elevated→High). Doesn't re-fire every second while already in High. Resets when band drops back down.

**The card:**
`AccidentRiskCard` shows an SVG semicircle gauge (the risk ring), the numeric score, the band label, and a ranked list of contributors with their individual point contributions. The ring colour sweeps from green to amber to red.

---

### Feature 10 — Emergency SOS

**Backend — state machine:**
The SOS system is a formal **finite state machine** with three states: `idle → armed → dispatched`.

- **Manual arm:** `POST /sos/arm` with a reason.
- **Auto-arm:** The SOS service subscribes to the event bus. When an advisory of type `accident_risk_high` or `collision_warning` arrives, it automatically calls `arm()`.
- **Countdown:** Once armed, a 15-second async countdown starts. The frontend polls `/sos/status` every second and shows the countdown.
- **Cancel:** `POST /sos/cancel` during the countdown resets to idle.
- **Dispatch:** If the countdown reaches zero, state transitions to `dispatched`. A CRITICAL advisory is published (bypasses debounce). A `POST /sos/reset` returns to idle.

**Why a state machine:** Prevents invalid transitions (can't dispatch from idle, can't cancel after dispatch). Explicit states make the logic auditable.

**The card:**
`SosCard` shows the current state with large clear labels, an animated countdown ring, and action buttons (Arm / Cancel / Reset) that change based on current state. Button states are disabled when the action is not valid in the current state.

---

### Feature 11 — My Mood (Drowsiness Wake-Up Audio)

**Frontend — Web Audio synthesis:**
Instead of bundling MP3 files (which would increase the app size and require server requests), we synthesize all three preset sounds algorithmically using the **Web Audio API** — a browser-native audio processing API:

- `default-alarm` — a harsh siren using an **LFO (Low Frequency Oscillator)** modulating the frequency of an oscillator between 800Hz and 1200Hz at 2Hz rate.
- `music-1` — a bright arpeggio loop using a series of scheduled oscillator notes (C5, E5, G5, C6) with a short attack-decay envelope.
- `music-2` — a calm pentatonic loop (C5, D5, F5, G5, A5) at a slower tempo with softer envelopes.

For uploaded sounds (MP3/WAV), the browser uses a standard `<audio>` element.

**Autoplay policy handling:** Modern browsers block audio until the user has interacted with the page. We listen for the first user gesture (click, keypress) to unlock the AudioContext, then queue the sound for when drowsiness is detected.

**IndexedDB storage:** Uploaded audio blobs are stored in **IndexedDB** (the browser's built-in key-value database for large objects). This means the uploaded sound persists across page refreshes without ever sending the audio file to the backend. The backend only stores the selection name and volume (a few bytes) via the `Preference` key-value model.

**Triggering logic:**
`MyMoodCard` polls `GET /api/v1/driver/drowsiness` every 1 second. When `live === true` AND `status ∈ {drowsy, microsleep}`, it starts the audio. Auto-stops when `status === alert`. A manual Stop button sets a `suppressUntilAlert` flag so the sound doesn't restart until the driver has been alert, then becomes drowsy again.

---

## Part B — In-Browser Detection Pipeline Architecture

All four browser detectors (face, object/hazard, signs, lane) share a common **Source → Detector → Sink** abstraction built in `frontend/src/lib/detection/`:

- **Source:** Where frames come from — live webcam (`getUserMedia`), video file (`HTMLVideoElement`), or static image (`HTMLImageElement`).
- **Detector:** The AI model wrapper. Each detector has a `detect(frame)` method that returns structured results.
- **Sink:** What to do with results — POST to backend ingest endpoint + draw overlay on canvas.
- **Runner (`runner.ts`):** Ties source to detector to sink. `runLive()` runs a `requestAnimationFrame` loop. `runVideoFile()` seeks through a video. `runImage()` processes one frame.
- **Overlay (`overlay.ts`):** Draws bounding boxes, face mesh connections, and lane lines on a `<canvas>` element overlaid on the video. Shows FPS counter.

**Shared UI — `DetectionSource.tsx`:**
Every card embeds this component. It renders the Live / Upload / Off toggle, starts/stops the runner, passes the canvas overlay ref, and shows the FPS readout and a `LiveDot` status indicator. This means the detection toggle UI is written once and reused across all 6 detection cards — no duplication.

---

## Part C — Database & Storage

**SQLite via SQLAlchemy 2.0:**
Three tables:
- `events` — every advisory that passes the decision engine. Indexed by `domain`, `severity`, and `created_at` for fast history queries.
- `vehicle_telemetry` — every OBD reading (engine temp, RPM, speed, voltage). `coolant_pct` and `oil_pressure_kpa` are nullable columns because they are not standard PIDs.
- `preferences` — a simple key/value store (key = string, value = JSON). Used by My Mood to persist `{selected, uploaded_name, volume}`.

**Why SQLite:** This is an edge device. SQLite requires no server, no configuration, runs from a single file, and handles the write load of one vehicle's telemetry easily. The file is `edge/backend/nexasecure.sqlite3`.

**Clearing state:** Deleting the `.sqlite3` file and restarting the backend clears all stored events and telemetry. Restart is required because monitors hold in-memory `.latest` state that a DB delete alone doesn't clear.

---

## Part D — Frontend Technology Stack

### NexaSecure AI (HUD Teal theme)
- **React 18** with functional components and hooks throughout. No class components.
- **TypeScript 5** — all props, API responses, and state are typed. Shared types in `lib/types.ts`.
- **Vite 5** — dev server with hot module replacement, production build with tree-shaking and code splitting.
- **Tailwind CSS 3** — utility-first styling. All design tokens (colours, spacing) in `tailwind.config.js`. The entire theme can be re-skinned by changing token values — the HUD Teal theme uses near-black `#03070d` base, teal `#2dd4bf` accent.
- **Progressive Web App (PWA)** — can be installed on the device. Works offline for the AI features (after the first load, all WASM models are cached by the service worker).

### GRSIP (Obsidian Amber theme)
- Same React/TypeScript/Vite/Tailwind stack.
- **React Router v6** — browser-history routing (not hash routing). Lazy-loaded bundles per module (code splitting) so the 7 modules only load when navigated to.
- **Recharts** — React-native charting library. Used for all government dashboards (bar, line, area, pie charts). **Important gotcha discovered:** never name a recharts data object field `ref` — Recharts spreads data onto React elements internally, which causes React to interpret `ref` as a string ref and crash. Fixed by renaming to `refNo`.
- **Leaflet (via react-leaflet)** — interactive map library. Used in the Monitor, Manage, and Respond modules for the Chennai road network map. Supports custom markers, polylines (road health overlays), popups, and 6 toggleable layers.
- **Tailwind blue-ramp override** — the Obsidian Amber theme maps the entire Tailwind `blue-*` colour ramp to amber. This means every `text-blue-400`, `bg-blue-600` etc. across the codebase automatically renders amber without touching any TSX files. A clean re-theme trick.

---

## Part E — GRSIP Backend Architecture

### Gov feature modules (`app/features/gov_*`)
Each government module mirrors the NexaSecure pattern (routes + schemas + service) but serves database-backed operational data instead of live sensor streams:

- **`gov_core`** — master data: roads, cameras, assets. The backbone that other modules reference.
- **`gov_auth`** — JWT-based login. `gov_seed/data.py` seeds the demo admin user. On login, returns a JWT stored in React context (not localStorage, to avoid XSS).
- **`gov_environment`** — calls the **Open-Meteo API** (free, no API key required) for real live weather data for Chennai (lat/lng coordinates). Computes a `road_weather_score` and flood risk flag from temperature, precipitation, and visibility values.
- **`gov_analyze`** — risk scoring engine for government data (separate from NexaSecure's fusion engine). Scores each road 0–100 based on: open road issues, traffic density, incident frequency, and infrastructure condition. Produces black-spot rankings, AI recommendations, and trend data.
- **`gov_respond`** — CRUD operations for emergencies, incidents, complaints, work orders, and notifications. Includes a reference-number generator (`ref_no`) for each entity type.
- **`gov_manage`** — departments, fleet vehicles, assets, user management with role-based access control (6 roles: admin, commissioner, inspector, engineer, officer, viewer).
- **`gov_improve`** — safety scoring algorithm (composite of traffic, infrastructure, incident, and complaint metrics), budget planning (ranks roads by cost-to-impact ratio), policy recommendation engine.
- **`gov_assistant`** — the AI Knowledge Hub floating chat. Receives user questions, builds context from the current city state, and returns structured answers.
- **`gov_seed`** — seeds all demo data on startup: 40 roads, 60 cameras, 5 departments, fleet vehicles, assets, incidents, complaints, officers. Makes the dashboard look populated from the first login.

---

## Part F — API Design

### NexaSecure AI — `/api/v1/*`
REST + WebSocket. Interactive docs auto-generated at `http://localhost:8000/docs` (Swagger UI, built into FastAPI).

**Ingest endpoints pattern:**
Every detection feature has a `POST .../ingest` endpoint. The browser calls this with structured numbers after each detection frame. The backend monitor receives the numbers, feeds them into the analyzer, and updates `.latest`. This decouples the browser detection rate from the backend processing rate.

**Response pattern:**
Every GET endpoint returns the monitor's `.latest` state object — a Pydantic model with `status`, `level`, `details`, and `timestamp`. This means the frontend can poll a GET endpoint or receive the same data via WebSocket push.

### GRSIP — `/gov/*`
Pure REST (no WebSocket for gov — the dashboard polls rather than streaming). The `govApi.ts` client uses a `usePolling` hook that calls a given API function every N milliseconds and returns the latest data plus a loading state. Poll intervals vary by volatility — weather every 60s, home stats every 20s, static data (roads list) every 120s.

---

## Part G — Testing

**Backend — 73 pytest tests:**
Tests are organised by feature (`tests/test_drowsiness.py`, `tests/test_distraction.py`, etc.). Each test file covers:
- **Analyzer unit tests** — pure function tests. Given these landmark values, what level should the analyzer return? Deterministic and fast (no HTTP, no DB).
- **API integration tests** — spin up the FastAPI app with a test SQLite database (in-memory), send real HTTP requests via `httpx.AsyncClient`, assert response shapes and status codes.

**Why 73 tests:** Started at 13 (Phase 0 skeleton), grew to 73 as features were added. The test count is the safest signal that the system behaves correctly — every feature addition was accompanied by its test file.

**Frontend — build verification:**
`npm run build` runs TypeScript type-checking (`tsc -b`) and then Vite's production bundler. A type error in any `.tsx` or `.ts` file fails the build. This acts as a compile-time test suite for the frontend.

---

## Part H — Security & Privacy Architecture

**Privacy invariants (enforced in code, not just policy):**
1. The browser detection pipeline only POSTs numbers, never frames. The ingest endpoint schemas accept numbers only — there is no endpoint that accepts raw image or video bytes from the browser.
2. The database schema stores metadata only (`events`, `telemetry`). There is no blob/media column anywhere.
3. Uploaded audio (My Mood) goes to IndexedDB — browser-local storage. The backend `PUT /mood` endpoint accepts only `{selected: string, uploaded_name: string, volume: number}` — it never receives the audio bytes.

**Authentication:**
- NexaSecure AI: No auth (single-user in-vehicle device, accessed on localhost).
- GRSIP: JWT (JSON Web Token). On login, the backend validates credentials (bcrypt-hashed password), issues a token with expiry. The React app stores it in memory (AuthContext), not localStorage. Every subsequent API call includes `Authorization: Bearer <token>` header. The current JWT secret is `dev-only-change-me` — replacing this in production is a documented backlog item.

**CORS:**
Backend allows `http://localhost:5173` and `http://127.0.0.1:5173` (Vite dev server). Must be locked down for production deployment.

---

## Summary Table — Technology Choices

| Layer | Technology | Why chosen |
|-------|-----------|-----------|
| Browser AI | MediaPipe Tasks Vision (WASM) | On-device, no GPU, 478-point face model with iris tracking, cross-browser |
| Browser CV | OpenCV.js (Canny + Hough) | Industry-standard lane detection, lazy-loadable, no training needed |
| Sign classifier | TensorFlow.js + GTSRB | Opt-in, standard format, drop-in model upgrade path |
| Backend framework | FastAPI (Python) | Async-native, auto-generates OpenAPI docs, Pydantic v2 integration |
| Database | SQLite + SQLAlchemy 2.0 | Zero-config, single-file, perfect for edge device; ORM keeps queries typed |
| Frontend framework | React 18 + TypeScript + Vite | Industry standard, fast HMR, tree-shaking, PWA support |
| Gov charts | Recharts | React-native, composable, handles 40-road datasets comfortably |
| Gov maps | Leaflet (react-leaflet) | Lightweight, tile-based, custom overlays, no API key needed |
| Gov weather | Open-Meteo API | Free, no API key, real Chennai data, structured JSON |
| Real-time | WebSocket (built into FastAPI) | Lower latency than polling for live advisory alerts |
| Audio synthesis | Web Audio API | Zero asset files, works offline, full control over sound design |
| Local storage | IndexedDB | Handles large blobs (audio), persists across sessions, browser-native |
| Testing | pytest + httpx | AsyncClient tests real HTTP paths; deterministic analyzer unit tests |

---

*For non-technical explanations of every feature, see TEAM_GUIDE.md.*
*For file-by-file code structure, see TECHNICAL_DOCUMENT.md.*

