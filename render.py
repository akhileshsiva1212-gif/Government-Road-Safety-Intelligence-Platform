# -*- coding: utf-8 -*-
"""Render all 19 NexaSecure AI slides and export PPTX + PDF."""
from build_deck import *   # engine + primitives
from build_deck import _hex  # underscore name not picked up by import *

# ============================================================ SLIDE 1 — COVER
def s01():
    fig, ax = new_slide(); hud_frame(ax)
    # faint orbital rings (automotive instrument feel)
    cx, cy = 980, 360
    for rr, a in [(250, 0.05), (190, 0.07), (130, 0.10)]:
        ax.add_patch(Circle((cx, cy), rr, fill=False, ec=(*_hex(TEAL), a), lw=1.4, zorder=2))
    for ang in np.linspace(0, 2*np.pi, 7, endpoint=False):
        ax.add_patch(Circle((cx+190*np.cos(ang), cy+190*np.sin(ang)), 4.5,
                     color=SKY, zorder=3, alpha=0.7))
    ax.add_patch(Circle((cx, cy), 92, fc=(*_hex(TEAL), 0.10), ec=(*_hex(TEAL), 0.55), lw=2, zorder=3))
    text(ax, cx, cy-8, "◈", size=58, color=TEAL, ha="center", va="center", z=4)
    text(ax, cx, cy+44, "EDGE  AI", size=12, color=SKY, ha="center", va="center", mono=True, weight="bold", z=4)

    chip(ax, 96, 150, "TATA  TECHNOLOGIES  ·  INNOVENT", color=SKY, size=11)
    text(ax, 92, 250, "NexaSecure", size=82, color=INK, weight="bold", va="center")
    text(ax, 96, 330, "AI", size=82, color=TEAL, weight="bold", va="center")
    ax.plot([98, 360], [392, 392], color=TEAL, lw=4, zorder=5, solid_capstyle="round")
    text(ax, 98, 430, "Edge-First  ·  Privacy-First  ·  Advisory-Only", size=21,
         color=INK, va="center", weight="bold")
    text(ax, 98, 470, "An on-device AI driver-assistance platform that watches the driver and the\nroad in real time — and never takes control of the car.",
         size=14.5, color=MUTED, va="top", spacing=1.4)
    # team strip
    glass(ax, 92, 556, 560, 92, r=18, fc=CARD_HI)
    accent_bar(ax, 92, 556, 92, TEAL)
    text(ax, 120, 582, "TEAM", size=11, color=TEAL, mono=True, weight="bold", va="center")
    text(ax, 120, 612, "AA ctrl", size=30, color=INK, weight="bold", va="center")
    text(ax, 360, 582, "INSTITUTION", size=11, color=SKY, mono=True, weight="bold", va="center")
    text(ax, 360, 606, "SRM Institute of Science\n& Technology", size=13.5, color=INK, va="center", spacing=1.25)
    footer(ax, 1); return emit(fig, "s01")

# ============================================================ SLIDE 2 — TEAM
def s02():
    fig, ax = new_slide(); slide_header(ax, 2, "Who we are", "Team Introduction")
    glass(ax, 40, 170, 760, 250, r=20)
    text(ax, 70, 200, "TEAM  AA ctrl", size=22, color=INK, weight="bold", va="top")
    text(ax, 70, 238, "Two-member team building production-grade edge-AI for road safety.",
         size=14, color=MUTED, va="top")
    members = [
        ("P Akhilesh Siva", "CSE — AI / ML", "AI pipeline · Backend · Edge-AI · Architecture", TEAL),
        ("T L Swarna Aishwarya", "CSBS", "Frontend · Dashboard UX · Detection Lab · QA", SKY),
    ]
    yy = 290
    for name, branch, role, col in members:
        glass(ax, 70, yy, 700, 58, r=14, fc=CARD); accent_bar(ax, 70, yy, 58, col)
        ax.add_patch(Circle((108, yy+29), 17, fc=(*_hex(col), 0.16), ec=(*_hex(col), 0.6), lw=1.4, zorder=6))
        text(ax, 108, yy+29, name.split()[1][0], size=16, color=col, ha="center", va="center", weight="bold", z=7)
        text(ax, 140, yy+13, name, size=16, color=INK, weight="bold", va="top")
        text(ax, 140, yy+36, role, size=11.5, color=MUTED, va="top")
        chip(ax, 612, yy+18, branch, color=col, size=10.5)
        yy += 70
    # mission card
    glass(ax, 830, 170, 410, 470, r=20, fc=CARD_HI)
    accent_bar(ax, 830, 170, 470, TEAL)
    kicker(ax, 880, 210, "Our mission")
    text(ax, 858, 244, "Make advanced driver\nsafety affordable,\nprivate, and offline.",
         size=23, color=INK, weight="bold", va="top", spacing=1.3)
    text(ax, 858, 372, "We believe life-saving AI should run\non the device you already own — not\nin a cloud that watches you.",
         size=13.5, color=MUTED, va="top", spacing=1.45)
    for i, (g, t) in enumerate([("◈", "Runs on-device"), ("◆", "Keeps video private"),
                                 ("▲", "Alerts, never controls")]):
        y = 470 + i*52
        icon_tile(ax, 858, y, 40, g, TEAL)
        text(ax, 912, y+20, t, size=14, color=INK, weight="bold", va="center")
    return None

# ============================================================ SLIDE 3 — PROBLEM
def s03():
    fig, ax = new_slide(); slide_header(ax, 3, "Why this matters", "The Problem")
    text(ax, 40, 150, "Human factors cause the vast majority of crashes — yet most safety tech is\nexpensive, cloud-dependent, or privacy-invasive.",
         size=15, color=MUTED, va="top", spacing=1.4)
    # big stat
    glass(ax, 40, 230, 360, 410, r=20, fc=CARD_HI); accent_bar(ax, 40, 230, 410, RED)
    text(ax, 70, 280, "~1.19M", size=58, color=RED, weight="bold", va="center")
    text(ax, 70, 332, "road-traffic deaths every year", size=15, color=INK, va="top", weight="bold")
    text(ax, 70, 360, "Source: WHO Global Status Report (industry statistic).",
         size=11.5, color=MUTED, va="top")
    ax.plot([70, 360], [402, 402], color=(1,1,1,0.08), lw=1)
    for i, (k, v) in enumerate([("Fatigue & drowsiness", "a leading factor in fatal night crashes"),
                                 ("Distraction", "“eyes off road” multiplies crash risk"),
                                 ("Late reaction", "seconds of warning save lives")]):
        y = 430 + i*64
        bullet(ax, 70, y, k, size=15, color=INK, marker=RED, sub=v)
    cards = [
        ("☾", "Driver Fatigue", "Microsleeps and drowsiness go\nunnoticed until it is too late.", AMBER),
        ("◎", "Driver Distraction", "Phones and glances pull attention\noff the road for critical seconds.", SKY),
        ("⚙", "Vehicle Failures", "Engine and battery faults escalate\nwithout early warning.", TEAL),
        ("◆", "Privacy Concerns", "Cloud dashcams stream your cabin\nvideo to remote servers.", GREEN),
    ]
    x0, y0, cw, chh = 430, 230, 392, 197
    for i, (g, t, d, c) in enumerate(cards):
        x = x0 + (i % 2) * (cw + 16); y = y0 + (i // 2) * (chh + 16)
        glass(ax, x, y, cw, chh, r=18); accent_bar(ax, x, y, chh, c)
        icon_tile(ax, x+26, y+26, 46, g, c)
        text(ax, x+88, y+38, t, size=18, color=INK, weight="bold", va="center")
        text(ax, x+26, y+96, d, size=13.5, color=MUTED, va="top", spacing=1.4)
    return None

# ============================================================ SLIDE 4 — MARKET
def s04():
    fig, ax = new_slide(); slide_header(ax, 4, "The opportunity", "Market Size & Future Potential")
    text(ax, 40, 150, "NexaSecure AI sits at the intersection of three fast-growing markets. (Figures are\nexternal industry estimates, shown for context — not project metrics.)",
         size=14.5, color=MUTED, va="top", spacing=1.4)
    cols = [
        ("ADAS", "Advanced Driver-\nAssistance Systems", "Tens of $billions", "Strong double-digit\nannual growth", TEAL),
        ("Edge AI", "On-device inference\n& acceleration", "Rapidly expanding", "Privacy + latency\ndrive adoption", SKY),
        ("DMS", "Driver-Monitoring\nSystems", "Regulation-driven", "Euro NCAP & GSR\nmandates from 2024+", GREEN),
    ]
    x0 = 40; cw = 386; gap = 16
    for i, (tag, sub, size, note, c) in enumerate(cols):
        x = x0 + i*(cw+gap)
        glass(ax, x, 232, cw, 250, r=20, fc=CARD_HI); accent_bar(ax, x, 232, 250, c)
        chip(ax, x+26, 256, tag, color=c, size=12)
        text(ax, x+26, 300, sub, size=15.5, color=INK, weight="bold", va="top", spacing=1.25)
        text(ax, x+26, 372, size, size=20, color=c, weight="bold", va="top")
        text(ax, x+26, 410, note, size=12.5, color=MUTED, va="top", spacing=1.35)
    # future opportunities band
    glass(ax, 40, 506, 1200, 140, r=18)
    kicker(ax, 90, 540, "Future opportunities")
    opps = ["OEM factory-fit", "Fleet monitoring", "Usage-based insurance",
            "Retrofit kits", "Smart-city & V2X"]
    for i, o in enumerate(opps):
        x = 72 + i*236
        icon_tile(ax, x, 576, 36, "▸", SKY)
        text(ax, x+46, 594, o, size=12.5, color=INK, weight="bold", va="center")
    return None

# ============================================================ SLIDE 5 — VISION
def s05():
    fig, ax = new_slide(); slide_header(ax, 5, "Direction", "Vision & Objectives")
    glass(ax, 40, 172, 560, 300, r=20, fc=CARD_HI); accent_bar(ax, 40, 172, 300, TEAL)
    kicker(ax, 90, 214, "Vision")
    text(ax, 68, 250, "A world where life-saving driver\nsafety runs on every vehicle —\nprivately, offline, and affordably.",
         size=22, color=INK, weight="bold", va="top", spacing=1.35)
    text(ax, 68, 388, "Why NexaSecure AI: it delivers real ADAS-grade\nmonitoring without cloud cameras, expensive sensors,\nor giving up control of the car.",
         size=13.5, color=MUTED, va="top", spacing=1.45)
    text(ax, 640, 184, "Objectives", size=18, color=INK, weight="bold", va="top")
    objs = [
        ("Run all AI on-device", "MediaPipe, TF.js & OpenCV.js — in the browser, no server."),
        ("Keep raw video private", "Only computed numbers leave the device; video never does."),
        ("Stay advisory-only", "Read vehicle data read-only; alert, never steer or brake."),
        ("Fuse every signal", "Driver, road & vehicle state fused into one risk score."),
        ("Be honest by design", "No mock data — a card idles until a real detection arrives."),
    ]
    y = 224
    for t, d in objs:
        glass(ax, 640, y, 600, 78, r=14)
        icon_tile(ax, 660, y+16, 46, "✓", TEAL)
        text(ax, 722, y+22, t, size=15.5, color=INK, weight="bold", va="top")
        text(ax, 722, y+46, d, size=12.5, color=MUTED, va="top")
        y += 86
    return None

# ============================================================ SLIDE 6 — SOLUTION
def s06():
    fig, ax = new_slide(); slide_header(ax, 6, "What we built", "Solution Overview")
    text(ax, 40, 150, "One integrated platform watches three domains at once and fuses them into a single,\nexplainable risk picture — all on the edge device.",
         size=15, color=MUTED, va="top", spacing=1.4)
    pillars = [
        ("◉", "Driver Monitoring", ["Drowsiness (EAR/MAR)", "Distraction & gaze", "Wake-up alerts"], TEAL),
        ("◈", "Road Monitoring", ["Hazards & collision", "Lane keeping", "Traffic signs"], SKY),
        ("⚙", "Vehicle Monitoring", ["Real OBD-II health", "Predictive maintenance", "Read-only & safe"], GREEN),
    ]
    x0 = 40; cw = 360; gap = 30
    for i, (g, t, items, c) in enumerate(pillars):
        x = x0 + i*(cw+gap)
        glass(ax, x, 232, cw, 250, r=20); accent_bar(ax, x, 232, 250, c)
        icon_tile(ax, x+26, 258, 52, g, c)
        text(ax, x+92, 284, t, size=18, color=INK, weight="bold", va="center")
        for j, it in enumerate(items):
            bullet(ax, x+30, 340 + j*40, it, size=14, color=INK, marker=c)
    # convergence -> risk
    for i in range(3):
        connect(ax, (220 + i*390, 482), (640, 545), color=TEAL, rad=0.0, lw=2)
    glass(ax, 430, 528, 420, 96, r=18, fc=(*_hex(TEAL), 0.10), ec=(*_hex(TEAL), 0.5), lw=1.6)
    icon_tile(ax, 458, 552, 48, "⊗", TEAL)
    text(ax, 522, 558, "Risk Assessment — Sensor Fusion", size=17, color=INK, weight="bold", va="top")
    text(ax, 522, 584, "All monitors → one 0–100 crash-risk score → advisories & SOS arming",
         size=12.5, color=MUTED, va="top")
    return None

# ============================================================ SLIDE 7 — MODULES
def s07():
    fig, ax = new_slide(); slide_header(ax, 7, "The core engine", "Core Safety Modules")
    text(ax, 40, 150, "Eleven real, in-browser modules — each with a backend analyzer and a live dashboard card.",
         size=14.5, color=MUTED, va="top")
    mods = [
        ("◉", "Driver Drowsiness", "EAR/MAR · PERCLOS", TEAL),
        ("◎", "Driver Distraction", "head pose · gaze", TEAL),
        ("⬡", "Traffic Sign Recog.", "STOP real · GTSRB opt-in", SKY),
        ("⚠", "Road Hazard", "object proximity", SKY),
        ("≡", "Lane Detection", "OpenCV Canny+Hough", SKY),
        ("◈", "Forward Collision", "distance · TTC", SKY),
        ("⊗", "Accident Prediction", "sensor fusion 0–100", AMBER),
        ("⚙", "Vehicle Health", "real read-only OBD-II", GREEN),
        ("⟲", "Predictive Maint.", "trend forecasting", GREEN),
        ("◆", "SOS System", "auto-arm · advisory", RED),
        ("▣", "Detection Lab", "dataset evaluation", TEAL),
    ]
    cols = 4; cw = 290; chh = 118; gx = 16; gy = 16; x0 = 40; y0 = 196
    for i, (g, t, d, c) in enumerate(mods):
        x = x0 + (i % cols)*(cw+gx); y = y0 + (i // cols)*(chh+gy)
        glass(ax, x, y, cw, chh, r=16); accent_bar(ax, x, y, chh, c)
        icon_tile(ax, x+20, y+18, 42, g, c)
        text(ax, x+76, y+30, t, size=14.5, color=INK, weight="bold", va="top")
        text(ax, x+76, y+54, d, size=11.5, color=MUTED, va="top", mono=True)
        text(ax, x+20, y+90, "REAL · IN-BROWSER", size=9.5, color=c, mono=True, weight="bold", va="top")
    # 12th slot: note
    x = x0 + 3*(cw+gx); y = y0 + 2*(chh+gy)
    glass(ax, x, y, cw, chh, r=16, fc=(*_hex(TEAL),0.08), ec=(*_hex(TEAL),0.4), lw=1.4)
    text(ax, x+cw/2, y+chh/2-12, "No mock data", size=16, color=TEAL, weight="bold", ha="center", va="center")
    text(ax, x+cw/2, y+chh/2+14, "cards idle until a real\ndetection arrives", size=11.5, color=MUTED, ha="center", va="center", spacing=1.3)
    return None

# ============================================================ SLIDE 8 — AI ASSISTANT (FUTURE)
def s08():
    fig, ax = new_slide(); slide_header(ax, 8, "Planned capability", "Built-In AI Assistant")
    future_badge(ax, 760, 92, "FUTURE ROADMAP — NOT YET BUILT")
    text(ax, 40, 152, "A proposed conversational co-pilot. This module is on the roadmap and is not implemented\nin the current build — shown here as planned scope.",
         size=14.5, color=FUTURE, va="top", spacing=1.4)
    feats = [
        ("◯", "Voice Commands", "Hands-free control of dashboard & alerts"),
        ("◉", "Driver Safety Guidance", "Spoken nudges when risk rises"),
        ("⚙", "Vehicle Health Queries", "“How is my battery?” answered from OBD data"),
        ("≡", "Route Recommendations", "Safety-aware routing suggestions"),
        ("⟲", "Maintenance Advice", "Plain-language service reminders"),
        ("◈", "Safety Explanations", "Why an alert fired, in human terms"),
    ]
    cols = 3; cw = 386; chh = 150; gx = 16; gy = 18; x0 = 40; y0 = 232
    for i, (g, t, d) in enumerate(feats):
        x = x0 + (i % cols)*(cw+gx); y = y0 + (i // cols)*(chh+gy)
        glass(ax, x, y, cw, chh, r=18, ec=(*_hex(FUTURE), 0.30))
        accent_bar(ax, x, y, chh, FUTURE)
        icon_tile(ax, x+24, y+24, 46, g, FUTURE)
        text(ax, x+86, y+36, t, size=16, color=INK, weight="bold", va="center")
        text(ax, x+24, y+92, d, size=13, color=MUTED, va="top", spacing=1.35)
        text(ax, x+24, y+chh-26, "PLANNED", size=10, color=FUTURE, mono=True, weight="bold", va="top")
    return None

# ============================================================ SLIDE 9 — CAPABILITIES
def s09():
    fig, ax = new_slide(); slide_header(ax, 9, "Platform strengths", "Key Capabilities")
    # Live today
    text(ax, 40, 150, "LIVE TODAY", size=13, color=TEAL, weight="bold", mono=True, va="top")
    live = [
        ("◐", "Offline Processing", "PWA + vendored runtimes run with no network"),
        ("◆", "Privacy-First", "Raw video never leaves the device"),
        ("●", "Real-Time Monitoring", "Live WebSocket feed at /api/v1/ws"),
        ("▦", "Cross-Platform", "Responsive dashboard — laptop & phone"),
        ("◉", "Explainable Outputs", "Raw numbers (EAR/MAR, yaw) + ranked risk"),
        ("✦", "Privacy & Safety by-Design", "Read-only OBD · advisory-only · on-device"),
    ]
    cols = 3; cw = 386; chh = 120; gx = 16; gy = 14; x0 = 40; y0 = 176
    for i, (g, t, d) in enumerate(live):
        x = x0 + (i % cols)*(cw+gx); y = y0 + (i // cols)*(chh+gy)
        glass(ax, x, y, cw, chh, r=16); accent_bar(ax, x, y, chh, TEAL)
        icon_tile(ax, x+22, y+20, 42, "✓", TEAL)
        text(ax, x+78, y+32, t, size=15, color=INK, weight="bold", va="top")
        text(ax, x+78, y+58, d, size=12, color=MUTED, va="top", spacing=1.3)
        text(ax, x+22, y+92, "BUILT", size=9.5, color=TEAL, mono=True, weight="bold", va="top")
    # Future
    text(ax, 40, 470, "ON THE ROADMAP", size=13, color=FUTURE, weight="bold", mono=True, va="top")
    fut = [("☾", "Night-Time / Low-Light Detection"), ("●", "Smart Recording"),
           ("◎", "Live Location Sharing (GPS)")]
    for i, (g, t) in enumerate(fut):
        x = 40 + i*(cw+gx)
        glass(ax, x, 498, cw, 120, r=16, ec=(*_hex(FUTURE),0.3)); accent_bar(ax, x, 498, 120, FUTURE)
        icon_tile(ax, x+22, 520, 42, "→", FUTURE)
        text(ax, x+78, 540, t, size=14.5, color=INK, weight="bold", va="top", spacing=1.25)
        text(ax, x+22, 588, "FUTURE ROADMAP", size=9.5, color=FUTURE, mono=True, weight="bold", va="top")
    return None

# ============================================================ SLIDE 10 — NOVELTY
def s10():
    fig, ax = new_slide(); slide_header(ax, 10, "Why we are different", "Novelty & Differentiation")
    rows = [
        ("Where AI runs", "In the vehicle (black box)", "Remote cloud servers", "In the browser, on-device"),
        ("Raw video", "Stays in unit", "Streamed to cloud", "Never leaves the device"),
        ("Works offline", "Partly", "No — needs network", "Yes — fully offline"),
        ("Vehicle control", "Sometimes acts", "Varies", "Advisory-only, read-only OBD"),
        ("Cost / hardware", "Expensive sensors", "Subscription + cloud", "Runs on existing devices"),
        ("Data honesty", "Vendor-dependent", "Vendor-dependent", "No mock data — real only"),
    ]
    x0, y0 = 40, 176; wlabel, wcol = 300, 296; rh = 60
    heads = [("", wlabel, MUTED), ("Traditional ADAS", wcol, MUTED),
             ("Cloud-Based Systems", wcol, MUTED), ("NexaSecure AI", wcol, TEAL)]
    x = x0
    for i, (htxt, w, c) in enumerate(heads):
        hl = (i == 3)
        glass(ax, x, y0, w-10, 50, r=12, fc=(*_hex(TEAL),0.12) if hl else CARD,
              ec=(*_hex(TEAL),0.6) if hl else (1,1,1,0.1), lw=1.6 if hl else 1.0)
        if htxt: text(ax, x+(w-10)/2, y0+25, htxt, size=14.5, color=c, weight="bold", ha="center", va="center")
        x += w if i == 0 else wcol
    for r, row in enumerate(rows):
        y = y0 + 58 + r*(rh+6)
        text(ax, x0+14, y+rh/2, row[0], size=13.5, color=INK, weight="bold", va="center")
        for ci in range(1, 4):
            cx = x0 + wlabel + (ci-1)*wcol
            hl = (ci == 3)
            glass(ax, cx, y, wcol-10, rh, r=12, fc=(*_hex(TEAL),0.09) if hl else CARD,
                  ec=(*_hex(TEAL),0.45) if hl else (1,1,1,0.07), lw=1.4 if hl else 1.0)
            col = TEAL if hl else MUTED
            mk = "✓ " if hl else ""
            text(ax, cx+18, y+rh/2, mk+row[ci], size=12.5, color=col,
                 weight="bold" if hl else "normal", va="center")
    return None

# ============================================================ SLIDE 11 — CHALLENGES
def s11():
    fig, ax = new_slide(); slide_header(ax, 11, "Engineering reality", "Challenges Faced")
    ch = [
        ("◈", "Edge-AI in the browser", "Running MediaPipe (WASM), TF.js and OpenCV.js\nfully on-device — heavy runtimes, no server."),
        ("⚡", "Real-time processing", "Keeping live inference at usable FPS while\ndrawing overlays and streaming over WebSocket."),
        ("⚙", "OBD-II integration", "A real read-only ELM327 serial driver — standard\nmode-01 PIDs, proven live via a software emulator."),
        ("◉", "Model optimization", "Choosing EfficientDet-Lite / Face Landmarker and\ntuning EAR/MAR & yaw thresholds for honest alerts."),
        ("⌫", "Removing all mock data", "Deleting every Mock*Source so cards idle honestly until a real detection — and fixing the stale-data paths it exposed."),
    ]
    x0, y0 = 40, 176; cw = 590; chh = 132; gx = 20; gy = 14
    for i, (g, t, d) in enumerate(ch):
        col = i % 2; rowi = i // 2
        x = x0 + col*(cw+gx); y = y0 + rowi*(chh+gy)
        if i == 4:
            x = 40; cw2 = 1200
            glass(ax, x, y, cw2, chh, r=18, fc=CARD_HI); accent_bar(ax, x, y, chh, AMBER)
            icon_tile(ax, x+26, y+24, 50, g, AMBER)
            text(ax, x+96, y+34, t, size=17, color=INK, weight="bold", va="top")
            text(ax, x+96, y+70, d, size=13.5, color=MUTED, va="top", spacing=1.35)
        else:
            glass(ax, x, y, cw, chh, r=18); accent_bar(ax, x, y, chh, TEAL if col==0 else SKY)
            icon_tile(ax, x+24, y+24, 48, g, TEAL if col==0 else SKY)
            text(ax, x+90, y+32, t, size=16, color=INK, weight="bold", va="top")
            text(ax, x+90, y+66, d, size=12.5, color=MUTED, va="top", spacing=1.35)
    return None

# ============================================================ SLIDE 12 — TECH IMPL
def s12():
    fig, ax = new_slide(); slide_header(ax, 12, "How it is built", "Technical Implementation")
    blocks = [
        ("Frontend", SKY, ["React 18 · TypeScript 5", "Vite 5 · Tailwind 3", "PWA (offline-capable)", "Feature-based cards"]),
        ("Backend", GREEN, ["Python 3.14 · FastAPI", "Uvicorn (ASGI)", "SQLAlchemy 2 · SQLite", "Modular monolith"]),
        ("AI Pipeline", TEAL, ["MediaPipe (WASM)", "TensorFlow.js", "OpenCV.js", "All on-device"]),
        ("Detection Pipeline", AMBER, ["Source → Detector → Sink", "runner · overlay", "live / video / image", "FPS + live overlay"]),
    ]
    x0, y0 = 40, 176; cw = 290; gx = 16; chh = 250
    for i, (t, c, items) in enumerate(blocks):
        x = x0 + i*(cw+gx)
        glass(ax, x, y0, cw, chh, r=18); accent_bar(ax, x, y0, chh, c)
        text(ax, x+24, y0+26, t, size=16.5, color=c, weight="bold", va="top")
        ax.plot([x+24, x+cw-24], [y0+58, y0+58], color=(1,1,1,0.08), lw=1)
        for j, it in enumerate(items):
            bullet(ax, x+26, y0+78 + j*40, it, size=12.5, color=INK, marker=c)
    # data flow strip
    glass(ax, 40, 452, 1200, 188, r=18, fc=CARD_HI)
    kicker(ax, 90, 488, "Data Flow — end to end")
    steps = ["Real\ndetector", "POST\n/ingest", "Feature\nanalyzer",
             "Decision\nengine", "Event\nbus", "SQLite\n+ WS", "Live\ndashboard"]
    n = len(steps); left = 70; right = 1212; span = right - left
    bw = 118; gap = (span - bw) / (n - 1)
    for i, s in enumerate(steps):
        cx = left + i*gap
        glass(ax, cx, 528, bw, 80, r=12, fc=CARD, ec=(*_hex(TEAL),0.35), lw=1.3)
        text(ax, cx+bw/2, 568, s, size=11.5, color=INK, ha="center", va="center", weight="bold", spacing=1.25)
        if i < n-1:
            connect(ax, (cx+bw, 568), (cx+gap, 568), color=TEAL, lw=2, glow=False)
    return None

# ============================================================ SLIDE 13 — ARCHITECTURE
def s13():
    fig, ax = new_slide(); slide_header(ax, 13, "System architecture", "End-to-End Pipeline")
    text(ax, 40, 150, "Camera → Edge AI → Backend → Decision Engine → Dashboard — raw video stays on the device.",
         size=14.5, color=MUTED, va="top")
    stages = [
        ("Camera /\nSensors", "Webcam · OBD-II", SKY, 90),
        ("Edge AI\n(in-browser)", "MediaPipe · TF.js\nOpenCV.js", TEAL, 330),
        ("Backend\nFastAPI", "WebSocket · SQLite", GREEN, 575),
        ("Decision\nEngine", "debounce + severity", AMBER, 820),
        ("Dashboard", "live cards + alerts", SKY, 1065),
    ]
    cy = 320; bw = 168; bh = 130
    for i, (t, sub, c, cx) in enumerate(stages):
        glass(ax, cx, cy, bw, bh, r=16, fc=(*_hex(c),0.10), ec=(*_hex(c),0.55), lw=1.8)
        text(ax, cx+bw/2, cy+40, t, size=15.5, color=INK, weight="bold", ha="center", va="center", spacing=1.2)
        text(ax, cx+bw/2, cy+92, sub, size=11, color=c, ha="center", va="center", mono=True, spacing=1.25)
        if i < len(stages)-1:
            connect(ax, (cx+bw, cy+bh/2), (stages[i+1][3], cy+bh/2), color=TEAL, lw=2.6)
    # privacy note between camera and edge
    text(ax, 270, cy-22, "raw video\nnever leaves ↓", size=10.5, color=GREEN, ha="center", va="bottom", mono=True, spacing=1.2)
    # tech rail
    glass(ax, 40, 504, 1200, 138, r=18)
    kicker(ax, 90, 538, "Key technologies in the pipeline")
    techs = [("MediaPipe", TEAL), ("TensorFlow.js", TEAL), ("OpenCV.js", TEAL),
             ("FastAPI", GREEN), ("WebSocket", GREEN), ("SQLite", GREEN), ("OBD-II", SKY)]
    x = 78
    for name, c in techs:
        w = chip(ax, x, 578, name, color=c, size=12.5, h=34, padx=16)
        x += w + 16
    return None

# ============================================================ SLIDE 14 — TECH STACK
def s14():
    fig, ax = new_slide(); slide_header(ax, 14, "The stack", "Technologies & Frameworks")
    groups = [
        ("Frontend", SKY, ["React 18", "TypeScript 5", "Vite 5", "Tailwind CSS 3", "PWA", "PostCSS"]),
        ("Edge AI / CV", TEAL, ["MediaPipe Tasks-Vision", "Face Landmarker (478)", "COCO ObjectDetector", "TensorFlow.js 4", "OpenCV.js (Canny+Hough)", "JSZip"]),
        ("Backend", GREEN, ["Python 3.14", "FastAPI · Uvicorn", "Pydantic v2", "SQLAlchemy 2 · SQLite", "python-jose / bcrypt", "pytest + httpx"]),
        ("Realtime & HW", AMBER, ["WebSocket /api/v1/ws", "In-process event bus", "Decision engine", "Read-only OBD-II", "python-OBD / ELM327", "Web Audio · IndexedDB"]),
    ]
    x0, y0 = 40, 176; cw = 290; gx = 16; chh = 360
    for i, (t, c, items) in enumerate(groups):
        x = x0 + i*(cw+gx)
        glass(ax, x, y0, cw, chh, r=18); accent_bar(ax, x, y0, chh, c)
        icon_tile(ax, x+24, y0+22, 44, "▣", c)
        text(ax, x+82, y0+44, t, size=15.5, color=c, weight="bold", va="center")
        ax.plot([x+24, x+cw-24], [y0+82, y0+82], color=(1,1,1,0.08), lw=1)
        for j, it in enumerate(items):
            text(ax, x+26, y0+104 + j*42, "▸ " + it, size=12.5, color=INK, va="top", mono=True)
    glass(ax, 40, 556, 1200, 84, r=16, fc=(*_hex(TEAL),0.08), ec=(*_hex(TEAL),0.4))
    text(ax, 640, 598, "All AI/CV runs on-device, in the browser — the backend never sees raw video.",
         size=14.5, color=INK, weight="bold", ha="center", va="center")
    return None

# ============================================================ SLIDE 15 — RESULTS
def s15():
    fig, ax = new_slide(); slide_header(ax, 15, "What works today", "Results & Achievements")
    stats = [("71", "backend\ntests pass", TEAL), ("11", "real safety\nmodules", SKY),
             ("3", "input modes\nper module", GREEN), ("0", "lines of\nmock data", AMBER)]
    for i, (n, lab, c) in enumerate(stats):
        x = 40 + i*296
        glass(ax, x, 172, 280, 120, r=18, fc=CARD_HI); accent_bar(ax, x, 172, 120, c)
        text(ax, x+26, 232, n, size=42, color=c, weight="bold", va="center")
        text(ax, x+116, 232, lab, size=13, color=INK, weight="bold", va="center", spacing=1.25)
    ach = [
        ("✓", "Real implementation", "Every feature has a backend analyzer + live card."),
        ("✓", "Working modules", "Drowsiness, distraction, signs, hazard, lane, collision."),
        ("✓", "OBD-II integration", "Real read-only driver — proven via ELM327 emulator."),
        ("✓", "Real-time dashboard", "Live WebSocket feed, alertness ring, sparklines."),
        ("✓", "Detection Lab", "Batch eval — accuracy, precision/recall, confusion."),
        ("✓", "Verified builds", "71 backend tests pass · frontend build passes."),
    ]
    x0, y0 = 40, 314; cw = 590; chh = 92; gx = 20; gy = 14
    for i, (g, t, d) in enumerate(ach):
        x = x0 + (i % 2)*(cw+gx); y = y0 + (i // 2)*(chh+gy)
        glass(ax, x, y, cw, chh, r=16); accent_bar(ax, x, y, chh, GREEN)
        icon_tile(ax, x+22, y+22, 46, "✓", GREEN)
        text(ax, x+84, y+28, t, size=15.5, color=INK, weight="bold", va="top")
        text(ax, x+84, y+54, d, size=12.5, color=MUTED, va="top")
    return None

# ============================================================ SLIDE 16 — FUTURE ROADMAP
def s16():
    fig, ax = new_slide(); slide_header(ax, 16, "Where we go next", "Future Roadmap")
    future_badge(ax, 700, 92, "ALL ITEMS BELOW ARE FUTURE — NOT YET BUILT")
    items = [
        ("▼", "Autonomous\nEmergency Takeover", "System assists control in\na critical emergency"),
        ("⊓", "Safe Roadside\nParking", "Guided pull-over when the\ndriver is incapacitated"),
        ("⊘", "Automatic\nEmergency Braking", "Active intervention on an\nimminent collision"),
        ("⇄", "Vehicle-to-Vehicle\n(V2V)", "Cars share hazard data\nin real time"),
        ("◈", "Smart City\nIntegration", "Infrastructure & traffic-\nsignal awareness"),
        ("▦", "Fleet\nManagement", "Cloud-side multi-vehicle\nsafety analytics"),
        ("◉", "AI Emergency\nCo-Pilot", "Conversational assistant\nin crises"),
    ]
    cols = 4; cw = 290; chh = 168; gx = 16; gy = 16; x0 = 40; y0 = 230
    for i, (g, t, d) in enumerate(items):
        x = x0 + (i % cols)*(cw+gx); y = y0 + (i // cols)*(chh+gy)
        glass(ax, x, y, cw, chh, r=16, ec=(*_hex(FUTURE),0.3)); accent_bar(ax, x, y, chh, FUTURE)
        icon_tile(ax, x+20, y+18, 42, g, FUTURE)
        text(ax, x+74, y+22, t, size=14, color=INK, weight="bold", va="top", spacing=1.2)
        text(ax, x+20, y+86, d, size=11.5, color=MUTED, va="top", spacing=1.35)
        text(ax, x+20, y+chh-24, "FUTURE", size=9.5, color=FUTURE, mono=True, weight="bold", va="top")
    xx = x0 + 3*(cw+gx); yy = y0 + (chh+gy)
    glass(ax, xx, yy, cw, chh, r=16, fc=(*_hex(FUTURE),0.08), ec=(*_hex(FUTURE),0.4))
    text(ax, xx+cw/2, yy+chh/2, "Advisory-only today →\nactive assistance tomorrow",
         size=13.5, color=FUTURE, weight="bold", ha="center", va="center", spacing=1.4)
    return None

# ============================================================ SLIDE 17 — LONG-TERM VISION
def s17():
    fig, ax = new_slide(); slide_header(ax, 17, "The big picture", "Long-Term Vision")
    future_badge(ax, 870, 92, "FORWARD-LOOKING VISION")
    text(ax, 40, 152, "NexaSecure AI evolves from an advisory monitor into a complete AI-assisted\nemergency-response platform — one layer at a time.",
         size=15, color=MUTED, va="top", spacing=1.4)
    stages = [
        ("Sense", "Monitor driver, road & vehicle on-device", TEAL, "TODAY"),
        ("Predict", "Fuse signals into crash-risk & forecasts", SKY, "TODAY"),
        ("Assist", "Voice co-pilot & active guidance", FUTURE, "FUTURE"),
        ("Intervene", "AEB & emergency takeover", FUTURE, "FUTURE"),
        ("Respond", "Auto-SOS, V2V & smart-city link", FUTURE, "FUTURE"),
    ]
    n = len(stages); x0 = 70; gap = (1180 - 70) / n
    ax.plot([110, 1180], [400, 400], color=(*_hex(TEAL),0.3), lw=3, zorder=2)
    for i, (t, d, c, tag) in enumerate(stages):
        cx = 110 + i*gap
        ax.add_patch(Circle((cx, 400), 16, fc=NAVY, ec=c, lw=2.6, zorder=5))
        ax.add_patch(Circle((cx, 400), 6, color=c, zorder=6))
        up = (i % 2 == 0)
        cy = 250 if up else 452
        glass(ax, cx-115, cy, 230, 120, r=16, ec=(*_hex(c),0.45), lw=1.5)
        accent_bar(ax, cx-115, cy, 120, c, w=4)
        text(ax, cx-92, cy+24, t, size=18, color=c, weight="bold", va="top")
        text(ax, cx-92, cy+56, d, size=12, color=INK, va="top", spacing=1.3)
        text(ax, cx-92, cy+98, tag, size=10, color=c, mono=True, weight="bold", va="top")
        connect(ax, (cx, cy+120 if up else cy), (cx, 384 if up else 416),
                color=c, lw=1.6, style="-", glow=False)
    return None

# ============================================================ SLIDE 18 — PROJECT ROADMAP
def s18():
    fig, ax = new_slide(); slide_header(ax, 18, "Execution plan", "Project Roadmap")
    phases = [
        ("Phase 1", "Completed", "Edge-AI platform: 11 modules, real OBD-II, dashboard, 71 tests, no mock data.", GREEN, "DONE"),
        ("Phase 2", "Testing", "Field validation on recorded/simulated data; tuning thresholds & FPS.", TEAL, "IN PROGRESS"),
        ("Phase 3", "Fleet Integration", "Opt-in cloud sync, multi-vehicle analytics & fleet dashboard.", SKY, "PLANNED"),
        ("Phase 4", "Production Readiness", "HTTPS/TLS, real auth, GPS, hardening & deployment.", AMBER, "PLANNED"),
        ("Phase 5", "OEM Partnerships", "Factory-fit integration & automotive-grade certification.", FUTURE, "FUTURE"),
    ]
    y = 184; rh = 86; gap = 8
    for i, (p, t, d, c, tag) in enumerate(phases):
        glass(ax, 40, y, 1200, rh, r=16, fc=CARD_HI if i==0 else CARD); accent_bar(ax, 40, y, rh, c)
        ax.add_patch(Circle((96, y+rh/2), 24, fc=(*_hex(c),0.14), ec=(*_hex(c),0.6), lw=2, zorder=6))
        text(ax, 96, y+rh/2, str(i+1), size=20, color=c, weight="bold", ha="center", va="center", z=7)
        text(ax, 150, y+24, f"{p} — {t}", size=17, color=INK, weight="bold", va="center")
        text(ax, 150, y+56, d, size=12.5, color=MUTED, va="center")
        chip(ax, 1040, y+rh/2-13, tag, color=c, size=11)
        # connector
        if i < len(phases)-1:
            ax.plot([96, 96], [y+rh, y+rh+gap], color=(*_hex(c),0.5), lw=2, zorder=4)
        y += rh + gap
    return None

# ============================================================ SLIDE 19 — THANK YOU
def s19():
    fig, ax = new_slide(); hud_frame(ax)
    cx, cy = 1010, 300
    for rr, a in [(170, 0.06), (120, 0.09)]:
        ax.add_patch(Circle((cx, cy), rr, fill=False, ec=(*_hex(TEAL), a), lw=1.4, zorder=2))
    ax.add_patch(Circle((cx, cy), 78, fc=(*_hex(TEAL),0.10), ec=(*_hex(TEAL),0.55), lw=2, zorder=3))
    text(ax, cx, cy, "◈", size=46, color=TEAL, ha="center", va="center", z=4)
    chip(ax, 92, 120, "TATA  TECHNOLOGIES  ·  INNOVENT", color=SKY, size=11)
    text(ax, 88, 210, "Thank You", size=72, color=INK, weight="bold", va="center")
    text(ax, 92, 270, "NexaSecure AI — Edge-First. Privacy-First. Advisory-Only.",
         size=18, color=TEAL, weight="bold", va="center")
    # team card
    glass(ax, 92, 330, 600, 250, r=20, fc=CARD_HI); accent_bar(ax, 92, 330, 250, TEAL)
    text(ax, 124, 360, "TEAM  AA ctrl", size=22, color=INK, weight="bold", va="top")
    mem = [("P Akhilesh Siva", "CSE — AI / ML", TEAL), ("T L Swarna Aishwarya", "CSBS", SKY)]
    for i, (nm, br, c) in enumerate(mem):
        y = 408 + i*64
        ax.add_patch(Circle((150, y+20), 18, fc=(*_hex(c),0.16), ec=(*_hex(c),0.6), lw=1.4, zorder=6))
        text(ax, 150, y+20, nm.split()[1][0], size=15, color=c, ha="center", va="center", weight="bold", z=7)
        text(ax, 184, y+10, nm, size=16.5, color=INK, weight="bold", va="top")
        text(ax, 184, y+34, br, size=12.5, color=MUTED, va="top")
    glass(ax, 92, 596, 600, 56, r=14)
    icon_tile(ax, 108, 600, 46, "◈", SKY)
    text(ax, 168, 624, "SRM Institute of Science & Technology", size=15, color=INK, weight="bold", va="center")
    footer(ax, 19); return None

# ----------------------------------------------------------------------------
ORDER = [s01, s02, s03, s04, s05, s06, s07, s08, s09, s10,
         s11, s12, s13, s14, s15, s16, s17, s18, s19]

def main():
    pdf_path = os.path.join(OUT, "NexaSecure_AI_Presentation.pdf")
    pptx_path = os.path.join(OUT, "NexaSecure_AI_Presentation.pptx")
    pngs = []
    with PdfPages(pdf_path) as pdf:
        for i, fn in enumerate(ORDER, 1):
            fn()  # builds current figure
            fig = plt.gcf()
            png = os.path.join(FRAMES, f"slide_{i:02d}.png")
            fig.savefig(png, dpi=200, facecolor=NAVY)
            pdf.savefig(fig, facecolor=NAVY)
            pngs.append(png)
            plt.close(fig)
            print(f"  slide {i:02d} ok")
    # PPTX (full-bleed 16:9)
    from pptx import Presentation
    from pptx.util import Inches
    prs = Presentation(); prs.slide_width = Inches(13.333); prs.slide_height = Inches(7.5)
    blank = prs.slide_layouts[6]
    for png in pngs:
        s = prs.slides.add_slide(blank)
        s.shapes.add_picture(png, 0, 0, width=prs.slide_width, height=prs.slide_height)
    prs.save(pptx_path)
    print("PDF :", pdf_path)
    print("PPTX:", pptx_path)

if __name__ == "__main__":
    main()
