# NexaSecure AI + GRSIP — Technical Details

A complete, plain-English summary of **everything technical** used in this project — the
frontend, the backend, the Edge-AI detection, the government platform, and what is new.
**No code, only the technology, architecture, and design decisions.**

> **One thing to know first:** NexaSecure AI uses **NO mock data**. Every reading on the
> driver dashboard comes from a **real detector**. The GRSIP government platform uses
> seeded demo data for its city-wide feeds. See Section 3 for details.

---

## 1. What This System Is

This repository contains **two products** sharing one FastAPI backend:

**NexaSecure AI** is an **edge-first, privacy-first, advisory-only driver-assistance platform**.
It watches the driver and the road in real time and raises safety advisories — but it never
takes control of the vehicle and it never sends your camera video to a server. All the heavy
AI runs **on the device / in the browser** (edge-first).

Three design principles drive every technical choice:

- **Edge-first** — the AI inference runs locally (in the browser, on the laptop, on the
  vehicle's edge computer), not in the cloud.
- **Privacy-first** — raw video and audio stay on the device; only small computed numbers
  and labels ever reach the backend.
- **Advisory-only** — the system alerts and informs; it never steers, brakes, or accelerates.

**GRSIP** (Government Road Safety Intelligence Platform) is a government command-centre built
on the same backend. It gives transport-department officers a city-wide view of Chennai's road
network across **7 operational modules** — Command Center, Prevent, Monitor, Analyze, Respond,
Manage, and Improve — each with its own dashboard, tables, charts, and map layers.
Theme: **Obsidian Amber** (graphite dark surfaces, amber `#F5A623` accent, emerald AI accent).
Demo login: **admin / grsip@2026**.

---

## 2. Edge AI — How the "AI" Actually Works

This is the core of the project. All the artificial-intelligence / computer-vision work
happens **at the edge** — inside the user's web browser on their own machine — not on a
remote server. This is what makes it "Edge AI."

**The AI models / engines used (all run in-browser, on-device):**

- **MediaPipe Tasks Vision (`@mediapipe/tasks-vision`)** — Google's on-device ML runtime,
  running as **WebAssembly (WASM)** in the browser:
  - **Face Landmarker** — tracks 478 facial landmarks live for **driver drowsiness** (eye
    and mouth geometry) and **driver distraction** (head pose and gaze direction).
  - **Object Detector (EfficientDet-Lite / COCO)** — detects objects on the road for
    **road hazards**, **forward-collision** estimation, and the **STOP sign**.
- **TensorFlow.js (`@tensorflow/tfjs`)** — runs an optional multi-class traffic-sign
  classifier (GTSRB-style) directly in the browser for signs beyond STOP. Loaded only when
  the model is provided.
- **OpenCV.js** — classic computer vision (Canny edge detection + Hough line transform)
  for **lane detection**, loaded on demand from a CDN.

**The key privacy guarantee of the Edge-AI design:** the camera frames are analyzed inside
the browser tab. Only the *results* — small numbers and labels such as "eye-aspect-ratio =
0.21", "head yaw = 30°", or "STOP sign detected" — are sent to the backend. **The raw video
never leaves the device.**

**Three input modes** are available for every detection feature:

1. **Live camera** — real-time inference on the webcam feed.
2. **Image / video upload** — run the same real detector over a file the user picks.
3. **Detection Lab** — batch-evaluate a real detector over a whole folder/zip of images and
   measure its accuracy.

---

## 3. No Mock Data — Real Detection Only

**This is important and intentional: the project contains no mock, fake, scripted, or demo
data of any kind.** Earlier in development there were "Mock*Source" generators that produced
fake readings to make the dashboard look alive. **Every one of them was deliberately removed.**

What that means in practice:

- Every Mock data source was deleted from the backend (driver, distraction, traffic signs,
  road hazard, lane, forward collision, and OBD vehicle data).
- The backend monitors now **idle and stay honest** until a **real** detection arrives. If
  no camera is live and no adapter is connected, the cards show an honest "warming up /
  not connected" state — they do **not** invent numbers.
- **Vehicle Health** shows real engine data **only** when a real OBD-II adapter is
  connected — otherwise it shows "disconnected." There is no demo mode.
- Where a real model genuinely cannot produce a value, the system reports **nothing**
  rather than fabricating it. For example, **oil pressure** and **coolant level** are not
  standard OBD-II readings, so they are reported as empty (`null`) instead of made up.
- The only "demo" path that still exists is for **testing the real pipeline without
  hardware** — a software ELM327 emulator that speaks the **real** OBD protocol over a
  socket, so the code path exercised is the genuine one, not a fake data feed.

In short: **what you see on screen is always the output of a real detector.**

---

## 4. Frontend — Technology Used

The frontend is a **Progressive Web App (PWA)** — a website that behaves like an installable
app and can run the AI offline.

**Core stack:**

- **React 18** — the UI library (component-based interface).
- **TypeScript 5** — strongly-typed JavaScript for safer code.
- **Vite 5** — the build tool and dev server (fast hot-reload, production bundling).
- **Tailwind CSS 3** (with **PostCSS** and **Autoprefixer**) — utility-first styling system.

**AI / detection libraries (in the browser):**

- **`@mediapipe/tasks-vision`** — face landmarks + object detection (WASM).
- **`@tensorflow/tfjs`** — optional multi-class traffic-sign classifier.
- **OpenCV.js** — lane detection (loaded lazily from a CDN).
- **`jszip`** — lets the Detection Lab read a whole `.zip` of images for batch evaluation.

**How the frontend is organized:**

- **Feature-based folders** under `src/features/` — each safety feature is its own card:
  driver camera, driver status, vehicle health, vehicle maintenance, road signs, road
  hazard, lane, forward collision, accident risk, SOS, and "My Mood."
- **A shared detection pipeline** (`src/lib/detection/`) built as a clean
  **Source → Detector → Sink** abstraction:
  - a *runner* that drives live / video / image inference,
  - an *overlay* renderer that draws the face mesh, bounding boxes, and lane lines on screen,
  - individual *detectors* (face, object/hazard, forward collision, sign detector, sign
    classifier, lane), and
  - an *OpenCV loader* that pulls OpenCV.js only when lane detection is used.
- **A shared detection UI** (`features/_shared`) gives every card the same Live / Upload /
  Off toggle, a live overlay, an FPS readout, and a live/off status dot.
- **A small client library** (`src/lib/`) for talking to the backend (`api.ts`), the live
  WebSocket (`ws.ts`), shared types, the face-mesh math, and visual style maps.
- **The "HUD Teal" theme** — an automotive instrument-cluster look (near-black background,
  teal + sky-blue accents, frosted-glass cards, an animated alertness ring, sparklines).
  All colors live in design tokens, so the whole app can be re-skinned by changing a few
  values.

---

## 5. Backend — Technology Used

The backend is a **modular monolith** — one service, cleanly split into feature modules.

**Core stack:**

- **Python 3.14** (the OBD path also supports 3.10–3.12 for the optional CV extras).
- **FastAPI** — the web framework (REST API + WebSocket).
- **Uvicorn** — the ASGI server that runs FastAPI.
- **Pydantic v2** + **pydantic-settings** — data validation and typed configuration from
  environment variables.
- **SQLAlchemy 2.0** — database layer (ORM), backed by **SQLite** for local edge storage.
- **python-jose** (JWT) + **passlib/bcrypt** — authentication scaffolding (token + password
  hashing).
- **pytest** + **httpx** — the test suite (currently **71 tests passing**).

**Optional, install-on-demand extras (kept out of the default install because they're heavy
or hardware-specific):**

- **python-OBD** (+ **pyserial**) — the **real, read-only** OBD-II serial driver.
- **ELM327-emulator** — a software ELM327 for testing the real OBD path without a car.
- **OpenCV + MediaPipe + NumPy** — only needed for an optional server-side camera source;
  the browser does the real detection by default.

**How the backend is organized (`edge/backend/app/`):**

- **`api/v1/`** — the versioned REST API and the realtime WebSocket router.
- **`features/`** — one folder per safety feature (see Section 7), each self-contained.
- **`decision_engine/`** — turns raw analyzer output into advisories with **debounce**
  (so an alert doesn't spam) and **severity** levels (info / warning / critical).
- **`events/`** — an **in-process event bus** so features can react to each other (e.g. SOS
  auto-arms when accident risk goes high).
- **`realtime/`** — the **WebSocket** broadcaster that pushes live updates to the dashboard.
- **`db/`** — SQLAlchemy models + a **repository pattern** (clean data-access layer) +
  a key/value `Preference` store.
- **`core/`** — typed configuration (all settings come from `NEXA_*` environment variables).
- **`workers/`** — background monitor loops.

**Data flow (end to end):**

> real detector (browser/adapter) → `POST .../ingest` → feature analyzer → decision engine
> (debounce + severity) → event bus → SQLite (history) **and** WebSocket → dashboard updates live.

---

## 6. Real-Time Communication

- The dashboard receives live updates over a **WebSocket** at **`/api/v1/ws`** (the realtime
  router is mounted under the `/api/v1` prefix).
- The frontend WebSocket client **auto-reconnects** if the connection drops.
- During development, **Vite proxies** both the REST API and the WebSocket upgrade to the
  backend so everything works from a single origin.

---

## 7. The Safety Features (What Each One Uses)

All eleven planned features have both a backend analyzer and a dashboard card.

1. **Vehicle Health** — real, **read-only** OBD-II serial driver (ELM327 via python-OBD).
   Reads only standard mode-01 PIDs + battery voltage; **never writes to the CAN bus**.
   Non-standard values (oil pressure, coolant level) are reported empty, not faked.
2. **Driver Drowsiness** — **real** in-browser MediaPipe face tracking; eye/mouth geometry
   (EAR / MAR) → PERCLOS, microsleep, and yawn analysis with edge-triggered alerts.
3. **Driver Distraction** — "eyes off the road" from head pose (yaw/pitch) + gaze, computed
   in-browser from the same face frames.
4. **Traffic Sign Recognition** — **real** in-browser STOP detection (MediaPipe object
   detector); an optional TensorFlow.js classifier adds the other sign classes.
5. **Predictive Maintenance** — least-squares **trend analysis** over real telemetry;
   forecasts time-to-threshold and warns honestly (no data in → no forecast).
6. **Road Hazard Detection** — in-browser object detection (proximity + in-path count).
7. **Lane Keeping** — in-browser **OpenCV.js** (Canny + Hough) lane-line detection.
8. **Forward Collision** — in-browser object detection → distance + time-to-collision.
9. **Accident Prediction** — **sensor fusion**: combines every other monitor's latest state
   into a single 0–100 crash-risk score and raises band-change advisories.
10. **SOS** — an auto-arming state machine (idle → armed → dispatched) with a cancelable
    countdown; **dispatch is advisory-only** (real eCall/SMS + GPS is a deployment concern).
11. **My Mood** — a drowsiness wake-up alert (this replaced the old "Security & Privacy"
    feature). Plays a chosen sound **only** when real drowsiness crosses the threshold. The
    sounds are **synthesized live with the Web Audio API** (no asset files needed), and any
    uploaded sound is stored **in the browser via IndexedDB** — the backend only remembers
    which sound was chosen, not the audio itself.

---

## 8. Detection Lab (New)

A dedicated tool (route `#/lab`) for **evaluating the real detectors on datasets**:

- Upload a folder, a `.zip`, or a set of images.
- Run a chosen **real** detector over every image.
- See a results gallery plus **accuracy, precision/recall, and a confusion matrix** when the
  images are labeled by subfolder (standard dataset layout).
- There is **no in-browser training** (infeasible) — this is real-model **evaluation**.

---

## 9. What's New (Recent Work)

- **GRSIP — Government Road Safety Intelligence Platform** (2026-08-06) — a full government
  command-centre built on top of the same backend, with 7 operational modules (Command Center,
  Prevent, Monitor, Analyze, Respond, Manage, Improve) and an Obsidian Amber theme.
- **Recharts `ref` field crash fixed** — a chart data object using the key `ref` caused Recharts
  v3 to crash blank. Never name a recharts data field `ref`. Renamed to `refNo`.
- **All mock data removed** — the NexaSecure AI platform is now **real-detection-only** (see Section 3).
- **In-browser Edge-AI detection pipeline** — a clean Source → Detector → Sink design with
  MediaPipe, TensorFlow.js, and OpenCV.js running entirely on-device.
- **Detection Lab** — batch dataset evaluation with accuracy / precision-recall / confusion
  matrix.
- **"My Mood" feature** — replaced "Security & Privacy"; a Web-Audio drowsiness wake-up
  alarm with IndexedDB-stored custom sounds.
- **Real OBD-II serial driver** — proven live end-to-end via a software ELM327 emulator over
  TCP, with honest `null`s for non-standard readings.
- **Live-WebSocket fix** — corrected the realtime path to `/api/v1/ws` (not `/ws`); Vite proxy
  carries `ws: true`; established the clean-reset procedure (clear SQLite + restart backend).
- **"HUD Teal" premium theme** — automotive instrument-cluster look for the NexaSecure AI dashboard.

---

## 10. Technology Summary (At a Glance)

**NexaSecure AI frontend:** React 18 · TypeScript 5 · Vite 5 · Tailwind CSS 3 (PostCSS, Autoprefixer) ·
PWA · MediaPipe Tasks Vision (WASM) · TensorFlow.js · OpenCV.js · JSZip · Web Audio API ·
IndexedDB · WebSocket client · "HUD Teal" theme.

**GRSIP frontend:** React 18 · TypeScript 5 · Vite 5 · Tailwind CSS 3 · React Router v6 ·
Recharts · Leaflet (MapView) · "Obsidian Amber" theme (graphite + amber `#F5A623` + emerald `#34D399`).
7 lazy-loaded module bundles. Floating AI Knowledge Hub chat.

**Backend (shared):** Python 3.14 · FastAPI · Uvicorn (ASGI) · Pydantic v2 + pydantic-settings ·
SQLAlchemy 2.0 + SQLite · python-jose (JWT) + passlib/bcrypt · in-process event bus ·
decision engine (debounce + severity) · repository pattern · WebSocket broadcaster ·
pytest + httpx (**73 tests passing**).

**Edge AI / Computer Vision:** MediaPipe Face Landmarker (478 points) · MediaPipe Object
Detector (EfficientDet-Lite / COCO) · TensorFlow.js sign classifier (GTSRB-style) ·
OpenCV.js (Canny + Hough) — **all running on-device, in the browser**.

**Hardware integration:** read-only OBD-II via python-OBD / ELM327 (USB/serial), with a
software ELM327 emulator for hardware-free testing of the real path.

**Design principles (NexaSecure AI):** Edge-first · Privacy-first (raw video never leaves the device) ·
Advisory-only · **No mock data — real detection only**.

**Design principles (GRSIP):** Role-based access · City-wide GIS visibility · AI-assisted
decision support · Advisory-only dispatch · Seeded demo data for all gov feeds.
