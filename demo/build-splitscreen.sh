#!/usr/bin/env bash
# build-splitscreen.sh — assemble the split-screen cut of the demo
# video (DK's direction, Dec 2, 2026; final build, Dec 2 later).
#
# AUDIO — HARD DEPENDENCY, READ THIS BEFORE REBUILDING:
# The narration track is demo/narration-corrected.mp3, a standalone
# audio file synthesized from the canonical script
# (demo/voiceover-script-final.md) in the Helio voice. This script
# takes audio ONLY from that file. It must NEVER take audio from the
# v2 mp4 again: the Dec 2 panel-4 rebuild did exactly that (the old
# version of this script mapped 1:a:0 from the v2 file) and silently
# regressed the shipped narration back to the Dec 1 track — the
# white-t-shirt/sweating line, the second read, two languages, the
# phone claim, and the 72-calls numbers all came back, and DK caught
# it. If narration-corrected.mp3 is missing, this script refuses to
# build. If the script text changes, re-synthesize the track FIRST
# (see demo/manga-video-script.md, "Final build" note).
#
# Layout: v2's timing grid is kept, so DK's own voice recording can
# replace the placeholder audio later with no picture re-edit. The
# title (0:00–0:08) and the end card (2:47–2:52) stay full-frame;
# EVERYTHING between is split — manga on the left telling the
# emotional beat, the CURRENT app (post specialist-panel build)
# performing the matching work on the right:
#
#   0:00–0:08  title (from v2)
#   0:08–0:26  SPLIT A  panel 1 (the fall)      | app: home -> letter lands -> card 01
#   0:26–0:48  SPLIT B  panel 2 (the chase)     | app: notice 19 card -> panel correction -> Core flag
#   0:48–1:14  SPLIT C  panel 1 detail (papers) | app: deadline + countdown -> panel confirmed -> Sources (citations)
#   1:14–1:33  SPLIT D  panel 5 (bedside)       | app: plain words, 4 languages -> calm card
#   1:33–1:44  SPLIT G  panel 3 (the walker)    | app: the caregiver's calm card
#   1:44–2:04  SPLIT H  panel 4 (CORRECTED — two hands only,
#              from demo/panels-fixed/panel-4.png)
#                                               | app: notice 17 card -> specialist corrections
#   2:04–2:19  SPLIT I  panel 5 (bedside)       | app: card 01 next three steps
#   2:19–2:34  SPLIT J  panel 6 (lanterns)      | app: usage meter (checks / tokens / budget)
#   2:34–2:47  SPLIT K  panel 7 (everyone)      | app: plain words x4 -> calm card
#   2:47–2:52  end card (288 live calls, $0.2886)
#
# Assets come from demo/prep-splitscreen-assets.py (manga canvases +
# end card) and demo/capture-app-screens.mjs (app stills), both
# writing to demo/split-assets/ by default.
#
# Usage: bash demo/build-splitscreen.sh [assetsDir] [workDir]
# Output: demo/deadline-guardian-splitscreen.mp4
set -euo pipefail

DEMO_DIR=$(cd "$(dirname "$0")" && pwd)
ASSETS=${1:-$DEMO_DIR/split-assets}
WORK=${2:-/tmp/split/work}
V2="$DEMO_DIR/deadline-guardian-manga-demo.mp4"
NARR="$DEMO_DIR/narration-corrected.mp3"
OUT="$DEMO_DIR/deadline-guardian-splitscreen.mp4"
mkdir -p "$WORK"

if [ ! -f "$NARR" ]; then
  echo "REFUSING TO BUILD: $NARR is missing." >&2
  echo "The narration must come from the corrected standalone track," >&2
  echo "never from the v2 mp4. Re-synthesize it from" >&2
  echo "demo/voiceover-script-final.md first." >&2
  exit 1
fi

ENC=(-c:v libx264 -preset medium -crf 19 -pix_fmt yuv420p -r 30)
CREAM=0xF3EFE3
TEAL=0x146E65

# --- seg0: title, from v2 (0:00–0:08) ---
ffmpeg -v error -y -ss 0 -t 8 -i "$V2" "${ENC[@]}" "$WORK/seg0.mp4"

# --- split segments ---
split3() { # out dur frames manga zoom img1 img2 img3 off1 off2
  ffmpeg -v error -y \
    -i "$ASSETS/$4" \
    -loop 1 -t "$2" -i "$ASSETS/$6" \
    -loop 1 -t "$2" -i "$ASSETS/$7" \
    -loop 1 -t "$2" -i "$ASSETS/$8" \
    -filter_complex "\
[0:v]scale=1888:2160,zoompan=z='$5':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=$3:s=944x1080:fps=30,settb=AVTB,format=yuv420p[mg];\
[1:v]format=yuv420p,fps=30,settb=AVTB[a1];\
[2:v]format=yuv420p,fps=30,settb=AVTB[a2];\
[3:v]format=yuv420p,fps=30,settb=AVTB[a3];\
[a1][a2]xfade=transition=fade:duration=0.7:offset=$9[ax];\
[ax][a3]xfade=transition=fade:duration=0.7:offset=${10}[app];\
[mg]pad=1920:1080:0:0:color=$CREAM[base];\
[base][app]overlay=976:0,drawbox=x=969:y=0:w=6:h=1080:color=$TEAL:t=fill,format=yuv420p[vout]" \
    -map "[vout]" -t "$2" "${ENC[@]}" "$WORK/$1"
}

split2() { # out dur frames manga zoom img1 img2 off1
  ffmpeg -v error -y \
    -i "$ASSETS/$4" \
    -loop 1 -t "$2" -i "$ASSETS/$6" \
    -loop 1 -t "$2" -i "$ASSETS/$7" \
    -filter_complex "\
[0:v]scale=1888:2160,zoompan=z='$5':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=$3:s=944x1080:fps=30,settb=AVTB,format=yuv420p[mg];\
[1:v]format=yuv420p,fps=30,settb=AVTB[a1];\
[2:v]format=yuv420p,fps=30,settb=AVTB[a2];\
[a1][a2]xfade=transition=fade:duration=0.7:offset=$8[app];\
[mg]pad=1920:1080:0:0:color=$CREAM[base];\
[base][app]overlay=976:0,drawbox=x=969:y=0:w=6:h=1080:color=$TEAL:t=fill,format=yuv420p[vout]" \
    -map "[vout]" -t "$2" "${ENC[@]}" "$WORK/$1"
}

split1() { # out dur frames manga zoom img1
  ffmpeg -v error -y \
    -i "$ASSETS/$4" \
    -loop 1 -t "$2" -i "$ASSETS/$6" \
    -filter_complex "\
[0:v]scale=1888:2160,zoompan=z='$5':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=$3:s=944x1080:fps=30,settb=AVTB,format=yuv420p[mg];\
[1:v]format=yuv420p,fps=30,settb=AVTB[app];\
[mg]pad=1920:1080:0:0:color=$CREAM[base];\
[base][app]overlay=976:0,drawbox=x=969:y=0:w=6:h=1080:color=$TEAL:t=fill,format=yuv420p[vout]" \
    -map "[vout]" -t "$2" "${ENC[@]}" "$WORK/$1"
}

# A: the fall -> the letter lands, extraction's card appears
split3 segA.mp4 17.8 534 mangaA.png "1+0.045*on/533" \
  app-home.png app-letter.png app-card01-top.png 4.3 9.3
# B: the chase -> notice 19 gets checked by the panel, then against the Core
split3 segB.mp4 22.2 666 mangaB.png "1+0.045*on/665" \
  app-card19-top.png app-card19-panel.png app-card19-core.png 6.3 14.3
# C: deadline panic -> code computes the deadline; the panel confirms;
# the card's Sources section (code-attached citations) closes the beat
split3 segC.mp4 26 780 mangaC.png "1.06-0.05*on/779" \
  app-card01-deadline.png app-card01-panel.png app-card01-sources.png 8.5 17.0
# D: you are not alone -> plain words in four languages, then the calm card
split2 segD.mp4 19.03 571 mangaD.png "1+0.045*on/570" \
  app-card01-words.png app-calm01.png 8.8

# --- close beats: split all the way (DK's direction, Dec 2) ---
# G: Rule 3 — it's about the person you're caring for -> the calm card
split1 segG.mp4 10.59 318 mangaG.png "1+0.045*on/317" \
  app-calm01.png
# H: Rule 4 — persistence; the corrected panel 4 (two hands only) ->
# notice 17's card and the specialist corrections on it
split2 segH.mp4 20.84 625 mangaH.png "1+0.045*on/624" \
  app-card17-top.png app-card17-panel.png 9.0
# I: Rule 5 — excellent mistakes, fixes built in -> the card's steps
split1 segI.mp4 14.54 436 mangaD.png "1+0.045*on/435" \
  app-card01-steps.png
# J: Rule 6 — leave an imprint; the run's arithmetic -> the usage meter
split1 segJ.mp4 15 450 mangaJ.png "1+0.045*on/449" \
  app-usage.png
# K: Rule 7 — you are not alone -> plain words in four languages, calm card
split2 segK.mp4 12.97 389 mangaK.png "1+0.045*on/388" \
  app-card01-words.png app-calm01.png 6.0

# --- segF: end card (2:47–2:52) ---
ffmpeg -v error -y -loop 1 -t 5.52 -i "$ASSETS/endcard.png" \
  -vf "format=yuv420p,fps=30" "${ENC[@]}" "$WORK/segF.mp4"

# --- concat picture, then lay the CORRECTED narration over it ---
# Audio comes from $NARR (demo/narration-corrected.mp3) — never from
# the v2 mp4. See the header note; this is the regression guard.
printf "file '%s'\n" "$WORK"/seg0.mp4 "$WORK"/segA.mp4 "$WORK"/segB.mp4 \
  "$WORK"/segC.mp4 "$WORK"/segD.mp4 "$WORK"/segG.mp4 "$WORK"/segH.mp4 \
  "$WORK"/segI.mp4 "$WORK"/segJ.mp4 "$WORK"/segK.mp4 "$WORK"/segF.mp4 > "$WORK/list.txt"
ffmpeg -v error -y -f concat -safe 0 -i "$WORK/list.txt" -c copy "$WORK/picture.mp4"
ffmpeg -v error -y -i "$WORK/picture.mp4" -i "$NARR" \
  -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 160k -shortest -movflags +faststart "$OUT"

echo "built $OUT"
ffprobe -v error -show_entries format=duration -of csv=p=0 "$OUT"
