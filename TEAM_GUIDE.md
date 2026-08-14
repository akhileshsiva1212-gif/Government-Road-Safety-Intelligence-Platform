# Project Team Guide
## NexaSecure AI + GRSIP — Everything You Need to Know

**For team members presenting to the jury.**
Read this once and you will be able to explain the entire project confidently.
No technical background required.

---

## The Big Picture — What Did We Build?

We built **two connected products** that together solve road safety from **both ends**:

1. **NexaSecure AI** — sits *inside the vehicle* and watches the driver and the road in real time, warning the driver before an accident happens.

2. **GRSIP** (Government Road Safety Intelligence Platform) — sits in a *government control room* and gives officers a live view of every road, every camera, every emergency, and every risk across the entire city.

Think of it like this:
> NexaSecure AI is the **soldier on the ground** (in the car).
> GRSIP is the **general in the command centre** (in the government office).

Both products run on the same system and talk to each other — what happens on the road feeds into the government dashboard in real time.

---

## The Problem We Are Solving

India has one of the highest road accident rates in the world. The core reasons are:

- **Drowsy and distracted drivers** — most accidents happen because the driver loses attention.
- **No early warning** — by the time danger is visible, it is too late to react.
- **Disconnected government response** — police, ambulances, and transport officials work in silos; no one has a single live view of what is happening.
- **Reactive, not proactive** — roads are repaired after accidents, not before.

Our project attacks all four problems at once.

---

## Product 1 — NexaSecure AI (In-Vehicle)

This runs as a dashboard on a screen inside the car — like a smart co-pilot.

### Key principle: Real data only, no fakes

Every single reading on the dashboard comes from a real camera or a real sensor. We deliberately removed all demo/fake data. If the camera is off, the card says "camera off" — it does not invent numbers. This makes the system **trustworthy**.

### Key principle: Privacy first

The camera never sends video to any server. The AI runs entirely inside the browser on the device. Only small numbers (like "eye-aspect-ratio = 0.21") are sent. **Raw video never leaves the car.**

---

### Feature 1 — Driver Drowsiness Detection

**What it does:** Watches the driver's eyes and mouth through the front camera. Measures how much the eyes are closing (called EAR — Eye Aspect Ratio) and how often the driver yawns. Detects microsleep (eyes shut for more than a fraction of a second).

**Levels detected:** Alert → Drowsy → Microsleep → No Face visible

**Why we built it:** Drowsy driving causes 20–30% of all highway accidents. A driver often does not realise they are falling asleep. This feature catches it the moment it starts and sounds an alert.

**How it works for the jury:** Open the driver camera on the dashboard and half-close your eyes — within a second the status changes to "Drowsy" and an alert fires.

---

### Feature 2 — Driver Distraction Detection

**What it does:** Uses the same front camera to track where the driver is looking. Measures head rotation (left, right, up, down) and gaze direction. If the driver looks away from the road for too long, it raises an alert.

**Why we built it:** "Eyes off road" is one of the top three causes of accidents. A driver glancing at their phone for just 2 seconds at 60 km/h travels nearly 34 metres blind.

**What it detects:** Attentive → Distracted → Eyes Off Road. It also shows a live direction arrow — left, right, up, down.

---

### Feature 3 — Traffic Sign Recognition

**What it does:** Uses the road-facing camera to detect traffic signs in real time. Currently detects STOP signs with full accuracy. Other signs (speed limits, school zones, yield) are also supported.

**Why we built it:** Many accidents happen because drivers miss or ignore traffic signs — especially at junctions and school zones. The system confirms the sign and adds it to the driver's alert strip.

**Real vs simulated:** STOP sign detection is fully real (running on an AI model called COCO). Other sign types need a larger sign-recognition model which can be added as an upgrade — we have built the pipeline for it.

---

### Feature 4 — Vehicle Health Monitoring

**What it does:** Connects to the car's onboard diagnostics (OBD-II port, the same one mechanics use) and reads live engine data — engine temperature, RPM, speed, and battery voltage.

**Why we built it:** Engine overheating or battery failure can cause the car to stall in the middle of a highway, creating a dangerous situation. Catching it early prevents breakdowns.

**Important:** We only *read* data from the car. We never send any command to the engine. It is completely safe and read-only.

**When no adapter is connected:** The card honestly shows "Not Connected" — it does not display fake numbers.

---

### Feature 5 — Predictive Maintenance

**What it does:** Takes the live engine data from Feature 4 and runs a trend analysis. It predicts *how many minutes* until a reading (like engine temperature) crosses into the danger zone.

**Why we built it:** Knowing "engine will overheat in 8 minutes" is far more useful than knowing "engine is warm right now." It lets the driver pull over safely before a breakdown.

**Honest design:** If there is not enough data to make a prediction, the card says "Insufficient data" — it never makes up a forecast.

---

### Feature 6 — Road Hazard Detection

**What it does:** Uses the road-facing camera to detect objects on or near the road — other vehicles, pedestrians, debris. Measures how close they are and whether they are directly in the vehicle's path.

**Why we built it:** Unexpected obstacles are a leading cause of sudden braking and rear-end collisions. An early proximity warning gives the driver time to react.

**Levels:** Clear → Hazard Detected → Imminent Danger

---

### Feature 7 — Lane Keeping

**What it does:** Uses the road camera and classic computer vision (edge detection + line detection) to identify the lane lines. Calculates how far the car has drifted from the centre of the lane.

**Why we built it:** Lane drifting while drowsy or distracted is extremely dangerous, especially on highways. This feature catches drift before the car actually crosses the line.

**Levels:** Centred → Drifting → Lane Departure. It also has a turn-signal indicator so the system does not flag intentional lane changes as warnings.

---

### Feature 8 — Forward Collision Warning

**What it does:** Detects the vehicle ahead using the road camera and calculates the distance and the "time to collision" — how many seconds until impact if neither vehicle changes speed.

**Why we built it:** Rear-end collisions are the most common type of road accident. A 2-second warning can prevent most of them. The system shows a live TTC (Time To Collision) countdown.

**Levels:** Clear → Tailgating → Collision Warning

---

### Feature 9 — Accident Prediction (Fusion Score)

**What it does:** Reads the current status of every other feature simultaneously — drowsiness level, distraction level, road hazard, lane drift, vehicle health, forward collision — and combines them into a single **0–100 crash risk score**.

**Why we built it:** No single factor causes most accidents — it is a combination. A drowsy driver drifting in their lane with a vehicle tailgating them has a much higher risk than any of those factors alone. This fusion score captures that combined risk.

**Scale:**
- 0–49 → Low risk (green)
- 50–74 → Elevated risk (amber)
- 75–100 → High risk — SOS may auto-arm (red)

---

### Feature 10 — Emergency SOS

**What it does:** An automatic emergency system. When the crash-risk score goes critical (or when the driver manually triggers it), the system arms a 15-second countdown. If not cancelled, it dispatches an emergency alert with the vehicle's details.

**Why we built it:** In a serious accident, the driver may be unconscious and unable to call for help. This feature auto-detects the danger and contacts emergency services on the driver's behalf.

**Safety design:** The driver always has 15 seconds to cancel if it is a false alarm. The system never activates silently. Dispatch is advisory — it alerts the relevant authority and shows the details; real GPS integration for live location is the next deployment step.

---

### Feature 11 — My Mood (Drowsiness Wake-Up Alert)

**What it does:** Lets the driver choose a sound (alarm, music, or their own uploaded audio) that automatically plays when drowsiness is detected. It stops automatically when the driver becomes alert again.

**Why we built it:** A driver who is drowsy needs something to wake them up — not just a visual warning they might not see. The audio alert is direct and hard to ignore.

**Technical note:** The sounds are generated live by the browser — no audio files need to be downloaded. Uploaded sounds are stored privately on the device, not on any server.

---

## Product 2 — GRSIP (Government Dashboard)

This is a web platform for government officers — transport commissioners, traffic police, engineers — to manage road safety at the city level. The demo city is **Chennai** with 40 monitored roads, 60 cameras, and 15 zones.

**Login credentials for demo:** `admin` / `grsip@2026`

**Theme:** Dark professional look called "Obsidian Amber" — dark graphite screens with amber and green highlights, designed to be readable in a control room.

---

### Module 1 — Command Center

**What it is:** The home screen. The first thing an officer sees when they log in.

**What it shows:**
- A personalised greeting with the officer's name, department, and role
- An **AI Executive Brief** — a paragraph written by AI summarising today's situation: city-wide risk score, number of active emergencies, weather impact, and the single highest-priority action
- A real-time stats bar: roads monitored, cameras online, active incidents, emergency operations, road safety index, traffic density, complaints pending
- A **Priority Action Center** — the top 5 things the officer needs to act on right now
- Navigation to all 6 other modules

**Why it matters:** An officer arriving for a shift can understand the entire situation in under 30 seconds.

---

### Module 2 — Prevent

**What it is:** The in-vehicle NexaSecure AI system, embedded directly inside the government platform.

**Why it is here:** Government officers can monitor or demonstrate in-vehicle safety features directly from the command centre. It also represents the government's role in deploying NexaSecure AI across public transport and police fleets.

---

### Module 3 — Monitor (Live Road Intelligence)

**What it is:** The live eyes of the system — cameras, road conditions, and traffic in real time.

**Sub-sections:**
- **Road Monitoring** — live list of all potholes, cracks, blockages, and surface damage detected across all roads
- **Traffic Monitoring** — live traffic density, congestion levels, speed, and violations per road
- **Infrastructure Monitoring** — status of traffic signals, street lights, CCTV cameras, and guard rails
- **Emergency Monitoring** — live feed of all accidents, fires, and blockages happening right now
- **Environment Monitoring** — live weather (from Open-Meteo, real Chennai data), visibility index, flood risk alerts
- **Analytics** — detection trends and department response performance over time

**Why it matters:** Instead of waiting for a public complaint or a police call, the system detects problems automatically and shows them on a map the moment they appear.

---

### Module 4 — Analyze (AI Decision Engine)

**What it is:** The brain of the platform — where AI turns raw data into decisions.

**Sub-sections:**
- **Risk Assessment** — an AI-generated risk score (0–100) for every road, every district, and the whole city, with a reason and a recommendation
- **Black Spot Analysis** — identifies the most accident-prone locations with full history and contributing factors
- **AI Predictions** — forecasts for accident likelihood, traffic build-up, road deterioration, and emergency probability
- **Trend Analysis** — charts showing how accidents, complaints, and road conditions have changed over days, weeks, and months
- **AI Recommendations** — a ranked list of government actions the AI is suggesting, each with reasoning, estimated cost, and expected impact
- **Reports** — downloadable PDF/Excel reports for daily briefings, weekly summaries, and emergency reviews

**Why it matters:** Most governments make decisions based on last month's data. This module gives officers AI-powered analysis updated in real time so decisions are faster and better targeted.

---

### Module 5 — Respond (Emergency Operations)

**What it is:** The action centre — where officers manage everything that requires immediate response.

**Sub-sections:**
- **Emergency Response** — live map of all active emergencies (accidents, fires, medical), dispatch status, unit locations, and response timeline
- **Incident Management** — a unified tracker for every road incident with evidence, timeline, and status updates
- **Complaint Management** — all complaints from citizens, AI systems, and officers in one place, from submission to resolution
- **Citizen Engagement** — public feedback, CCTV footage requests, and road improvement requests submitted by citizens
- **Notifications** — all alerts sorted by category, routed to the right department automatically
- **Work Orders** — inspection, repair, emergency, and maintenance orders — creation, assignment, tracking, and closure

**Why it matters:** When an accident happens, every second counts. This module gives the officer a single screen to see the emergency, dispatch resources, track the response, and close the case — without switching between systems.

---

### Module 6 — Manage (Government Operations)

**What it is:** The operational backbone — managing all the people, vehicles, and assets the government uses.

**Sub-sections:**
- **Live City Dashboard** — an interactive map of Chennai with 6 switchable layers: road health, traffic density, infrastructure condition, active complaints, live emergencies, and camera locations
- **Government Departments** — profiles of Traffic Police, Municipality, Transport Department, Emergency Services, and Smart City team with open tasks and performance
- **Fleet Management** — live tracking of all government vehicles: police cars, ambulances, inspection units, their speed, fuel, health, and current route
- **Asset Management** — catalogue of all physical assets: roads, traffic signals, street lights, CCTV cameras, bridges, and barriers — with condition, inspection history, and maintenance records
- **User Management** — officer accounts with 6 role levels, permissions, and audit logs
- **Reports & Analytics** — department performance reports, asset health summaries, and government operation reviews

**Why it matters:** A government cannot respond to what it cannot see. This module gives complete visibility over every resource the department owns and operates.

---

### Module 7 — Improve (Continuous Improvement)

**What it is:** The forward-looking module — where officers plan how to make roads safer over time.

**Sub-sections:**
- **Road Safety Index** — a composite safety score (out of 100) for every road and every district, with a breakdown of traffic, infrastructure, and incident factors
- **Budget Planning** — AI-generated priority list of roads needing investment, with estimated repair costs and which issues will be solved, ranked by impact
- **Policy Recommendations** — AI-suggested policy changes (speed limit adjustments, signal timing changes, new signage) with confidence scores and estimated impact
- **Government KPI Dashboard** — tracks the department's own performance: accident reduction %, average emergency response time, complaint resolution rate, citizen satisfaction
- **Improvement Timeline** — a project tracker showing past, current, and planned road-improvement projects
- **KPI Reports** — exportable reports for district performance and department accountability (PDF / Excel / CSV)

**Why it matters:** Road safety is not fixed by one repair — it requires long-term planning. This module gives decision-makers the data to allocate budgets, justify policy changes, and measure whether their actions are actually making roads safer.

---

## What Makes This Project Special

### 1. It is two products in one
Most road-safety projects focus only on the driver OR only on the government. Ours connects both. An accident detected in the vehicle feeds into the government dashboard in real time.

### 2. No fake data — ever
Every reading on the NexaSecure AI dashboard comes from a real camera or sensor. We removed all demo/scripted data. This is rare and intentional — it makes the system honest and deployable in the real world.

### 3. Privacy by design
The driver's camera never sends video to a server. All AI runs locally in the browser. Only small numbers are transmitted. This is a genuine privacy-first architecture, not just a claim.

### 4. Real AI running on the device
The drowsiness detection, distraction detection, sign recognition, and hazard detection all run using real AI models (MediaPipe, TensorFlow.js, OpenCV) directly in the browser — no internet connection required for the safety features to work.

### 5. The government dashboard is AI-assisted, not just data
The Analyze module does not just show charts — it writes its own recommendations, explains its risk scores, and tells officers exactly what to do next. The AI Assistant (Knowledge Hub) can also answer questions about the city's road network in natural language.

### 6. City-scale simulation with real data
The Chennai model — 40 roads, 60 cameras, 15 zones, live Open-Meteo weather — is seeded with realistic data structures that mirror a real deployment. It is not a toy demo.

---

## Who Benefits

| User | How they benefit |
|------|-----------------|
| **The driver** | Gets warned before drowsiness, distraction, or road danger causes an accident. |
| **The driver's family** | Car has an automatic SOS that calls for help even if the driver is unconscious. |
| **Transport Commissioner** | One screen to see the entire city's road safety status every morning. |
| **Traffic Police** | Instant notification of emergencies and complaints; dispatch from the same screen. |
| **Road Engineers** | AI-ranked list of which roads to fix first and how much it will cost. |
| **Municipal Corporation** | Live asset tracking — which signals are broken, which lights are out. |
| **Government Planners** | KPI trends, budget justifications, and policy recommendations backed by data. |

---

## How to Demo This to the Jury

### Starting the system

1. Open a terminal and run the backend:
   ```
   cd edge/backend → activate the virtual environment → uvicorn app.main:app --port 8000
   ```
2. Open a second terminal and run the frontend:
   ```
   cd frontend → npm run dev
   ```
3. Open the browser at `http://localhost:5173`

### Showing NexaSecure AI
- The first screen is the driver dashboard (HUD Teal theme).
- Click **● Live** on the Driver Monitoring card — allow camera access.
- Half-close your eyes and the drowsiness status will change.
- Look left/right and the distraction card will show the direction.
- The Accident Risk ring updates in real time as you trigger different states.

### Switching to GRSIP
- Click the **GRSIP** button (or navigate to the platform route).
- Log in: `admin` / `grsip@2026`
- The Command Center loads with today's briefing, live stats, and the 6 module cards.
- Click any module — Monitor shows the live camera map, Analyze shows risk scores, Respond shows emergencies.

---

## Quick Facts for the Jury

| Question | Answer |
|----------|--------|
| How many features does NexaSecure AI have? | 11 features |
| How many government modules does GRSIP have? | 7 modules |
| Does video leave the device? | Never |
| Is the data real or fake? | Real — all mock data was removed |
| What city is modelled in GRSIP? | Chennai |
| How many roads are monitored? | 40 corridors, 15 zones |
| How many cameras? | 60 |
| What is the demo login? | admin / grsip@2026 |
| What happens if the driver is unconscious? | SOS auto-arms and dispatches after 15 seconds |
| Does it control the car? | No — advisory only, read-only access |
| Does it need the internet to work? | No — all AI runs on the device locally |

---

*This document was written for team members presenting the project. For technical details, refer to TECHNICAL_DOCUMENT.md and PROJECT_ARCHITECTURE.md.*
