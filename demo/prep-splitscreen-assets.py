#!/usr/bin/env python3
"""Prep the still assets for the split-screen re-cut
(demo/build-splitscreen.sh consumes them; demo/capture-app-screens.mjs
produces the app-side stills into the same directory).

Crops DK's v6 seven-panel manga sheet into the panels the split beats
use, lays each on a 944x1080 cream canvas (one video half-frame, in
v2's presentation style), and renders the end card with the current
live numbers.

Usage: python3 demo/prep-splitscreen-assets.py [outDir] [sheetPath]
"""
from PIL import Image, ImageDraw, ImageFont
import os, sys

OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(
    os.path.dirname(os.path.abspath(__file__)), "split-assets"
)
SHEET = (
    sys.argv[2]
    if len(sys.argv) > 2
    else os.path.expanduser(
        "~/workspace/goals/entrepreneur-s-guide-to-an-ai-cto/files/"
        "manga-rough-draft/media-generation-seven-rules-manga-sheet-v6-0-"
        "2c1a2de7-b876-4d3b-b484-5107ba7f69eb.webp"
    )
)
os.makedirs(OUT, exist_ok=True)
CREAM = (243, 239, 227)  # sampled from v2's frames
TEAL = (20, 110, 101)  # sampled from v2's end-card title

sheet = Image.open(SHEET).convert("RGB")

# Panel boxes detected from the sheet's border lines (2px inset).
# Grid: rows y 45-497 / 522-972 / 997-1374 / 1400-1876;
# cols x 49-622 / 653-1230 (panel 7 spans both columns).
P1 = sheet.crop((50, 46, 621, 496))  # the fall / the hallway
P2 = sheet.crop((653, 46, 1228, 496))  # the family table / the chase
P3 = sheet.crop((50, 523, 621, 971))  # Rule 3 — the walker
P5 = sheet.crop((50, 1000, 621, 1372))  # bedside, the Arizona iced tea
P6 = sheet.crop((653, 998, 1228, 1373))  # Rule 6 — the lantern ceremony
P7 = sheet.crop((50, 1401, 1228, 1875))  # Rule 7 — everyone has the phone
# Detail crop of panel 1: the phone + sprite + flying papers
P1d = sheet.crop((347, 82, 621, 487))


def canvas_fit_w(panel, W=944, H=1080, target_w=872):
    c = Image.new("RGB", (W, H), CREAM)
    w, h = panel.size
    nh = round(h * target_w / w)
    c.paste(panel.resize((target_w, nh), Image.LANCZOS), ((W - target_w) // 2, (H - nh) // 2))
    return c


def canvas_fit_h(panel, W=944, H=1080, target_h=1000):
    c = Image.new("RGB", (W, H), CREAM)
    w, h = panel.size
    nw = round(w * target_h / h)
    c.paste(panel.resize((nw, target_h), Image.LANCZOS), ((W - nw) // 2, (H - target_h) // 2))
    return c


canvas_fit_w(P1).save(f"{OUT}/mangaA.png")
canvas_fit_w(P2).save(f"{OUT}/mangaB.png")
canvas_fit_h(P1d).save(f"{OUT}/mangaC.png")
canvas_fit_w(P5).save(f"{OUT}/mangaD.png")
# Close-beat canvases (full-length split, Dec 2 final build)
canvas_fit_w(P3).save(f"{OUT}/mangaG.png")
canvas_fit_w(P6).save(f"{OUT}/mangaJ.png")
canvas_fit_w(P7).save(f"{OUT}/mangaK.png")

# Panel 4 full-frame canvas for the close segment — from the
# hand-corrected panel (demo/panels-fixed/panel-4.png: the Dec 1
# standalone fix still carried the sheet's extra hand on the head;
# the correction removes only that hand, art otherwise untouched).
# Fitted by height on a 1920x1080 cream canvas, matching v2's close
# presentation; build-splitscreen.sh applies the slow zoom.
P4 = Image.open(
    os.path.join(os.path.dirname(os.path.abspath(__file__)), "panels-fixed", "panel-4.png")
).convert("RGB")
c4 = Image.new("RGB", (1920, 1080), CREAM)
w4, h4 = P4.size
nw4 = round(w4 * 1000 / h4)
c4.paste(P4.resize((nw4, 1000), Image.LANCZOS), ((1920 - nw4) // 2, (1080 - 1000) // 2))
c4.save(f"{OUT}/panel4-canvas.png")
# Half-frame version for the full-length split close (segH left side)
canvas_fit_h(P4).save(f"{OUT}/mangaH.png")

# End card — v2's layout, updated live numbers (288 calls, $0.2737)
W, H = 1920, 1080
card = Image.new("RGB", (W, H), CREAM)
d = ImageDraw.Draw(card)
BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
REG = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"


def centered(y, text, font_path, size, color):
    f = ImageFont.truetype(font_path, size)
    box = d.textbbox((0, 0), text, font=f)
    d.text(((W - (box[2] - box[0])) / 2, y), text, font=f, fill=color)


centered(345, "DEADLINE GUARDIAN", BOLD, 92, TEAL)
centered(505, "Built entirely with Muse Ember", REG, 44, (30, 30, 30))
centered(565, "24 notices · 288 live calls · $0.2737 of the $10 budget", REG, 40, (30, 30, 30))
centered(645, "The caregiver guide you never knew you needed. (Until you need it)", BOLD, 44, (30, 30, 30))
centered(705, "A Setchan AI project — Daniel Kaneshiro", REG, 36, (30, 30, 30))
card.save(f"{OUT}/endcard.png")
print("manga canvases + end card written to", OUT)
