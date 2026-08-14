# -*- coding: utf-8 -*-
"""
NexaSecure AI — Hackathon deck builder (HUD-Teal automotive style).
Renders 19 slides with matplotlib, then exports an identical-looking
PPTX (full-bleed images) and PDF (PdfPages). No external assets needed.
"""
import os
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch, FancyArrowPatch, Circle, Polygon, Rectangle, Wedge
from matplotlib.backends.backend_pdf import PdfPages
from matplotlib import font_manager as fm

# ----------------------------------------------------------------------------
# Palette  (mirrors the app's real "HUD Teal" theme)
# ----------------------------------------------------------------------------
BG_TOP   = (0.016, 0.035, 0.075)   # #04090f near-black navy
BG_BOT   = (0.035, 0.086, 0.16)    # #0a1629
NAVY     = "#0a1526"
TEAL     = "#2dd4bf"
SKY      = "#38bdf8"
INK      = "#e8f1f8"
MUTED    = "#8ea6b8"
FAINT    = "#5b7186"
GREEN    = "#34d399"
AMBER    = "#fbbf24"
RED      = "#f87171"
FUTURE   = "#f59e42"   # roadmap / future accent (amber-orange)
CARD     = (1, 1, 1, 0.045)
CARD_HI  = (1, 1, 1, 0.07)

W, H = 1280, 720
plt.rcParams["font.family"] = "DejaVu Sans"
plt.rcParams["font.sans-serif"] = ["DejaVu Sans"]
MONO = "DejaVu Sans Mono"

OUT = os.path.dirname(os.path.abspath(__file__))
FRAMES = os.path.join(OUT, "_deck_frames")
os.makedirs(FRAMES, exist_ok=True)

# ----------------------------------------------------------------------------
# Background
# ----------------------------------------------------------------------------
def _bg_array(h=720, w=1280):
    top = np.array(BG_TOP); bot = np.array(BG_BOT)
    t = np.linspace(0, 1, h)[:, None, None]
    img = top[None, None, :] * (1 - t) + bot[None, None, :] * t
    img = np.repeat(img, w, axis=1)
    yy, xx = np.mgrid[0:h, 0:w]
    def glow(cx, cy, r, color, a):
        d2 = ((xx - cx) ** 2 + (yy - cy) ** 2) / (r ** 2)
        g = np.exp(-d2) * a
        for i, c in enumerate(color):
            img[:, :, i] = np.clip(img[:, :, i] + g * c, 0, 1)
    glow(w * 0.82, h * 0.10, 360, (0.18, 0.83, 0.75), 0.16)   # teal top-right
    glow(w * 0.08, h * 0.92, 420, (0.22, 0.74, 0.97), 0.10)   # sky bottom-left
    return img

_BG = _bg_array()

def new_slide():
    fig = plt.figure(figsize=(12.8, 7.2), dpi=200)
    ax = fig.add_axes([0, 0, 1, 1]); ax.set_xlim(0, W); ax.set_ylim(H, 0); ax.axis("off")
    ax.imshow(_BG, extent=[0, W, H, 0], aspect="auto", zorder=0, interpolation="bilinear")
    return fig, ax

# ----------------------------------------------------------------------------
# Primitives
# ----------------------------------------------------------------------------
def glass(ax, x, y, w, h, r=18, fc=CARD, ec=(1,1,1,0.10), lw=1.2, z=2):
    p = FancyBboxPatch((x, y), w, h, boxstyle=f"round,pad=0,rounding_size={r}",
                       linewidth=lw, edgecolor=ec, facecolor=fc, zorder=z,
                       mutation_aspect=1)
    ax.add_patch(p); return p

def accent_bar(ax, x, y, h, color=TEAL, w=5, z=4):
    ax.add_patch(Rectangle((x, y), w, h, color=color, zorder=z))

def text(ax, x, y, s, size=16, color=INK, weight="normal", ha="left", va="top",
         mono=False, alpha=1.0, style="normal", z=5, spacing=None):
    fam = MONO if mono else "DejaVu Sans"
    t = ax.text(x, y, s, fontsize=size, color=color, fontweight=weight, ha=ha, va=va,
                family=fam, alpha=alpha, style=style, zorder=z)
    if spacing: t.set_linespacing(spacing)
    return t

def kicker(ax, x, y, s):
    text(ax, x, y, s.upper(), size=12.5, color=TEAL, weight="bold", mono=True, va="center")
    # small leading tick
    ax.add_patch(Rectangle((x-22, y-1.2), 14, 2.4, color=TEAL, zorder=5))

def heading(ax, x, y, s, size=33):
    text(ax, x, y, s, size=size, color=INK, weight="bold", va="top")

def chip(ax, x, y, s, color=TEAL, fc=None, size=11.5, padx=11, h=24):
    fc = fc if fc else (*_hex(color), 0.14)
    w = padx*2 + len(s) * size * 0.62
    glass(ax, x, y, w, h, r=h/2, fc=fc, ec=(*_hex(color), 0.5), lw=1.0, z=6)
    text(ax, x + w/2, y + h/2, s, size=size, color=color, weight="bold", ha="center",
         va="center", mono=True, z=7)
    return w

def future_badge(ax, x, y, label="FUTURE ROADMAP"):
    w = 22 + len(label) * 7.6
    glass(ax, x, y, w, 26, r=13, fc=(*_hex(FUTURE), 0.16), ec=(*_hex(FUTURE), 0.6), lw=1.2, z=8)
    text(ax, x + w/2, y + 13, label, size=11.5, color=FUTURE, weight="bold", ha="center",
         va="center", mono=True, z=9)
    return w

def bullet(ax, x, y, s, size=15.5, color=INK, marker=TEAL, sub=None):
    ax.add_patch(Polygon([[x, y], [x+9, y+5.5], [x, y+11]], closed=True, color=marker, zorder=6))
    text(ax, x + 20, y + 1, s, size=size, color=color, weight="bold", va="top")
    if sub:
        text(ax, x + 20, y + 22, sub, size=12, color=MUTED, va="top")

def connect(ax, p1, p2, color=TEAL, lw=2.4, style="-|>", rad=0.0, glow=True):
    if glow:
        ax.add_patch(FancyArrowPatch(p1, p2, arrowstyle="-", lw=lw+5,
                     color=(*_hex(color), 0.18), connectionstyle=f"arc3,rad={rad}",
                     zorder=3, shrinkA=6, shrinkB=6))
    ax.add_patch(FancyArrowPatch(p1, p2, arrowstyle=style, lw=lw, color=color,
                 mutation_scale=16, connectionstyle=f"arc3,rad={rad}", zorder=4,
                 shrinkA=6, shrinkB=6))

def hud_frame(ax):
    c = (*_hex(TEAL), 0.34); L = 26; off = 26
    for (cx, cy, dx, dy) in [(off, off, 1, 1), (W-off, off, -1, 1),
                             (off, H-off, 1, -1), (W-off, H-off, -1, -1)]:
        ax.plot([cx, cx+dx*L], [cy, cy], color=c, lw=1.6, zorder=5, solid_capstyle="round")
        ax.plot([cx, cx], [cy, cy+dy*L], color=c, lw=1.6, zorder=5, solid_capstyle="round")

def footer(ax, n, total=19):
    text(ax, 40, H-26, "NexaSecure AI", size=11, color=FAINT, weight="bold", va="center", mono=True)
    text(ax, W/2, H-26, "Tata Technologies InnoVent", size=10.5, color=FAINT, va="center", ha="center", mono=True)
    text(ax, W-40, H-26, f"{n:02d} / {total:02d}", size=11, color=TEAL, va="center", ha="right", mono=True)
    ax.plot([40, W-40], [H-44, H-44], color=(1,1,1,0.06), lw=1, zorder=4)

def _hex(c):
    if isinstance(c, tuple): return c[:3]
    c = c.lstrip("#"); return tuple(int(c[i:i+2], 16)/255 for i in (0, 2, 4))

def slide_header(ax, n, kick, title, total=19):
    kicker(ax, 62, 70, kick)
    heading(ax, 40, 86, title)
    ax.plot([42, 150], [128, 128], color=TEAL, lw=3, zorder=5, solid_capstyle="round")
    hud_frame(ax); footer(ax, n, total)

# small icon glyph inside a rounded square
def icon_tile(ax, x, y, s=46, glyph="●", color=TEAL):
    glass(ax, x, y, s, s, r=12, fc=(*_hex(color), 0.13), ec=(*_hex(color), 0.45), lw=1.2, z=6)
    text(ax, x+s/2, y+s/2, glyph, size=20, color=color, ha="center", va="center", z=7)

SAVE = []
def emit(fig, name):
    p = os.path.join(FRAMES, name + ".png")
    fig.savefig(p, dpi=200, facecolor=NAVY)
    SAVE.append((p, fig))
    return p
