#!/usr/bin/env bash
# build-final.sh — assemble the FINAL cut: DK's own voice fitted to the
# split-screen picture (Dec 2, 2026, evening; submission cut).
#
# AUDIO: demo/narration-dk.wav — DK's own recording (one continuous
# take of demo/voiceover-script-final.md), pause-trimmed only: every
# detected silence scaled x0.30 (clamped 0.08-0.50s), voice at 1.00x,
# no tempo change anywhere. Speech-only edited track: 175.53s.
#
# PICTURE: same assets/layout as build-splitscreen.sh, but each
# segment is re-timed to DK's natural pace per beat (his take ran
# 199.4s raw; the picture stretches to meet his voice, per his
# direction "adjust it to meet the video needs"). App-still crossfade
# offsets are scaled by the same per-segment ratio as the original
# build. Total runtime 176.43s — under the 3:00 hackathon cap.
# Segment grid (start = cumulative):
#   seg0 title 4.83 | A Rule 1 19.67 | B facility 20.25 | C app 26.69
#   D cards 21.69 | G Rule 3 14.00 | H Rule 4 19.26 | I Rule 5 16.87
#   J Rule 6 13.98 | K Rule 7 11.62 | F end card 7.56 (DK's closing line over it)
# The placeholder cut (deadline-guardian-splitscreen.mp4) is untouched.
set -euo pipefail
DEMO_DIR=$(cd "$(dirname "$0")" && pwd)
ASSETS=${1:-$DEMO_DIR/split-assets}
WORK=${2:-$DEMO_DIR/.final-work}
V2="$DEMO_DIR/deadline-guardian-manga-demo.mp4"
NARR="$DEMO_DIR/narration-dk.wav"
OUT="$DEMO_DIR/deadline-guardian-final.mp4"
mkdir -p "$WORK"
if [ ! -f "$NARR" ]; then echo "REFUSING TO BUILD: $NARR missing" >&2; exit 1; fi
ENC=(-c:v libx264 -preset medium -crf 19 -pix_fmt yuv420p -r 30)
CREAM=0xF3EFE3
TEAL=0x146E65
ffmpeg -v error -y -ss 0 -t 4.83 -i "$V2" "${ENC[@]}" "$WORK/seg0.mp4"
split3() {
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
split2() {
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
split1() {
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
split3 segA.mp4 19.67 590 mangaA.png "1+0.045*on/589" \
  app-home.png app-letter.png app-card01-top.png 4.75 10.28
split3 segB.mp4 20.25 607 mangaB.png "1+0.045*on/606" \
  app-card19-top.png app-card19-panel.png app-card19-core.png 5.75 13.04
split3 segC.mp4 26.69 801 mangaC.png "1.06-0.05*on/800" \
  app-card01-deadline.png app-card01-panel.png app-card01-sources.png 8.73 17.45
split2 segD.mp4 21.69 651 mangaD.png "1+0.045*on/650" \
  app-card01-words.png app-calm01.png 10.03
split1 segG.mp4 14.00 420 mangaG.png "1+0.045*on/419" \
  app-calm01.png
split2 segH.mp4 19.26 578 mangaH.png "1+0.045*on/577" \
  app-card17-top.png app-card17-panel.png 8.32
split1 segI.mp4 16.87 506 mangaD.png "1+0.045*on/505" \
  app-card01-steps.png
split1 segJ.mp4 13.98 420 mangaJ.png "1+0.045*on/419" \
  app-usage.png
split2 segK.mp4 11.62 349 mangaK.png "1+0.045*on/348" \
  app-card01-words.png app-calm01.png 5.38
ffmpeg -v error -y -loop 1 -t 7.56 -i "$ASSETS/endcard.png" \
  -vf "format=yuv420p,fps=30" "${ENC[@]}" "$WORK/segF.mp4"
printf "file '%s'\n" "$WORK"/seg0.mp4 "$WORK"/segA.mp4 "$WORK"/segB.mp4 \
  "$WORK"/segC.mp4 "$WORK"/segD.mp4 "$WORK"/segG.mp4 "$WORK"/segH.mp4 \
  "$WORK"/segI.mp4 "$WORK"/segJ.mp4 "$WORK"/segK.mp4 "$WORK"/segF.mp4 > "$WORK/list.txt"
ffmpeg -v error -y -f concat -safe 0 -i "$WORK/list.txt" -c copy "$WORK/picture.mp4"
# No -shortest: the picture intentionally holds the end card 0.9s past
# the end of DK's closing line.
ffmpeg -v error -y -i "$WORK/picture.mp4" -i "$NARR" \
  -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 160k -movflags +faststart "$OUT"
echo "built $OUT"
ffprobe -v error -show_entries format=duration -of csv=p=0 "$OUT"
