# Demo video — the manga cut, v2 (DK's directions, Tue Dec 1, 2026 evening)

DK replaced the filmed demo with his manga — "let's make our video the
manga book i was writing" — then made it his: the true story (June 28,
the fall, the facility's failures, the chase, the extension), panel 4's
extra hand fixed, and the real app screens working inside the story
instead of the sprite carrying the product proof. **DK does not need to
be on camera.** He can re-voice the narration himself later; the cut is
submittable as-is.

- File: `demo/deadline-guardian-manga-demo.mp4` — 1920×1080, **2:52**
  (cap 3:00). v2 supersedes the 2:35 v1 cut (git history keeps both).
- Narration: synthesized voice (Helio). DK's rules are the spine; his
  title, tagline, and closing "Ask Caregiver" line are verbatim; the
  story beats are his own, corrected by him on Dec 1.
- App screens are REAL captures of the web app (which runs the full
  pipeline in the browser): home screen, notice 01's card, notice 19's
  specialist correction, the plain-words explanations, and the calm
  card. The app UI runs the whole pipeline (extract → specialist panel
  → Core checks → word-for-word check → deadline → four language
  specialists → card + calm), all 24 notices, `app/?notice=NN` deep
  links. (The panel expansion landed Dec 2, after this cut was made;
  the screens in the video show the same beats in their earlier
  second-read form. DK's re-narration is the next step.)

## Segment map (v2)

| Time | Visual | Narration beat |
|---|---|---|
| 0:00 | Title card (book title, verbatim) | "The First Care Giver Guide You Never Knew You Needed. This is Deadline Guardian." |
| 0:08 | Panel 1 — blindsided | Rule 1: June 28, 2026 — the fall, subcranial bleeding, ER, skilled nursing. The NOMNC (Notice of Medicare Non-Coverage): two days to discharge. "We weren't ready." |
| 0:26 | Panel 2 — the family table | The people they relied on — the facility, the social worker — failed them. Almost missed the appeal deadline; chased the Medicare plan provider themselves; five-day extension. Still weren't ready, but had more time. |
| 0:48 | **App: home screen → card 01 → notice 19's correction** | "That's why I'm building this." Brother/AI division of labor (Rule 2). Ember reads; a panel of specialists checks it, each owning one slice; code computes the deadline. |
| 1:14 | **App: plain-words explanations → calm card** | One card, plain words in English, Japanese, Spanish, and Tagalog. The caregiver's calm card — the caregiver's screen to hand to their loved one: the number, the day, the words to say. "AI reads. Code checks. People decide." |
| 1:33 | Panel 3 — the walker | Rule 3: It's not about you. |
| 1:44 | Panel 4 — the worst night (**extra hand fixed**) | Rule 4: Persistence trumps talent. Notice 17's recovered fields; "not in the document" is an answer. |
| 2:04 | Panel 5 — bedside, the Arizona iced tea | Rule 5: Make excellent mistakes. |
| 2:19 | Panel 6 — the lantern ceremony | Rule 6: Leave an imprint. 24 notices, 288 calls, twenty-nine cents. |
| 2:34 | Panel 7 — everyone has the phone | Rule 7 (DK's): "You are not alone. Ask Caregiver, and it will give you the numbers to call, and the help you seek, from people that can help. You are not alone." |
| 2:47 | End card | Built entirely with Muse Ember · $0.2886 of $10 · tagline verbatim. |

The canonical narration DK records from is
`demo/voiceover-script-final.md`. The filmed script
(`demo/script-3min.md`) is the on-camera variant of the same beats,
updated to the same facts (specialist panel, four languages,
caregiver's calm card, 288 calls / $0.2886).

## Split-screen re-cut (DK's direction, Wed Dec 2, 2026)

- File: `demo/deadline-guardian-splitscreen.mp4` — 1920×1080, **2:52**
  (172.49s, frame-identical runtime to v2). v2 stays untouched as the
  fallback.
- **Same timing grid; narration corrected and re-synthesized
  (Dec 2, 2026)** — see "Narration — corrected" below. When DK
  records his own voice, the swap needs no picture re-edit.
- The four middle beats go split-screen: manga on the left telling the
  emotional beat, the app on the right performing the matching work at
  the same moment. The app side was **re-captured from the current app**
  (post specialist-panel build, commit `23aff6d`) in its honest browser
  demo mode (MockTransport) — home screen, notice 01's text landing in
  the box, notice 01's action card (computed deadline + countdown,
  panel-confirmed), notice 19's card (Numbers specialist's QIO-phone
  correction with attribution, the Core State check flagging the number
  against the family's Core record, in red), the four-language plain
  words, and the caregiver's calm card.
- Open (title) and close (panels 3–7) stay full-frame, reused from v2;
  the end card was rebuilt with the current live numbers (288 live
  calls, $0.2737) — v2's end card still showed the Dec 1 run's figures.

## Final build — full-length split + audio-source fix (Dec 2, 2026, later)

The third and final build of the split-screen cut. Two structural
changes, both DK's direction or DK's catch:

- **Split-screen all the way.** The split layout (manga left / app
  right, 944px halves, teal divider) no longer stops at 1:33 — it
  runs from the end of the title (0:08) to the end card (2:47).
  Only the title and the end card stay full-frame. New close beats:
  1:33 panel 3 (the walker) | the caregiver's calm card · 1:44
  panel 4 (the hand-corrected panel, two hands only) | notice 17's
  card → its specialist corrections · 2:04 panel 5 (bedside) |
  notice 01's next three steps · 2:19 panel 6 (lantern ceremony) |
  the app's usage meter (checks / tokens / budget line) · 2:34
  panel 7 (everyone has the phone) | plain words ×4 → calm card.
  App stills were re-captured from the current app into
  `demo/split-assets/` (three new: notice 17 top + panel, notice
  01's steps, the usage screen) and are committed with the build.
- **The audio regression is fixed at the source.** The previous
  rebuild (`ec9933f`) overwrote the corrected narration because
  `build-splitscreen.sh` mapped its audio from the v2 mp4 — the
  Dec 1 track (white-t-shirt/sweating line, second read, two
  languages, phone claim, 72 calls / ten cents, no NOMNC full
  name) silently returned, and DK caught it by ear. The build
  script now takes audio ONLY from the committed standalone track
  `demo/narration-corrected.mp3`, synthesized fresh from the
  current canonical script (`demo/voiceover-script-final.md`,
  including Dec 2's later additions: Core as her single source of
  truth and identity, the four-language choice with Filipino /
  Tagalog, Rule 3 about the parent, Rule 5's built-in fixes). The
  script refuses to build if that file is missing, and its header
  states the dependency so no future rebuild can regress it
  silently. Five segments whose additions outgrew their slots at
  the default pace were synthesized at a faster native Helio rate
  (113–136) rather than time-compressed; the rest are at 100.
- **Verified on the final committed file, not the work files:**
  full faster-whisper transcription of the shipped mp4 — the
  NOMNC full name lands at 0:18–0:22; panel + Core language at
  0:48–1:13 ("against her core, her single source of truth and
  identity"); the four-language choice at 1:18–1:24 ("English,
  Japanese, Spanish, or Filipino, Tagalog, spoken at home"); Rule
  3 at 1:33–1:44 about the parent, ending "Proving who she is was
  my biggest pain point. It still is."; Rule 4 at 1:44–2:03 with
  no phone claim ("not in the document. It never invents."); Rule
  5 at 2:04–2:19 with medication management / checks / reminders;
  "24 notices, 288 calls, 27 cents" at 2:23–2:29. String sweep of
  the transcript: no "t-shirt," "sweat," "second read,"
  "seventy-two," "72 calls," "ten cents," "for mom," or
  English-and-Japanese-only list anywhere. Frame grabs at 98 /
  115 / 132 / 146 / 160s confirm the split persists through every
  close beat, panel 4 shows exactly two hands (phone at the ear,
  hand flat on the table, hair uninterrupted), and the end card
  (170s) carries 288 live calls / $0.2737. Full decode scan: no
  errors. Runtime 172.49s.
- **Finish build (Dec 2, later still — the shipped file now):**
  rebuilt after the FINAL live panel run (288 calls, $0.2886 —
  the run whose live cards all carry Sources sections) and the
  app-screen re-capture. Segment C now closes on the card's
  Sources section (deadline → panel → citations), and the end
  card carries the final run's exact numbers ($0.2886). Verified
  on the shipped mp4 itself: full faster-whisper transcription —
  NOMNC full name at 0:18–0:22; "single source of truth and
  identity" at 1:05–1:08; the four-language choice at 1:18–1:24;
  Rule 3 at 1:33–1:44 ending "my biggest pain point. It still
  is."; Rule 4 at 1:49–2:02 with no phone claim; Rule 5 at
  2:07–2:18 with medication management / checks / reminders.
  String sweep: no "t-shirt," "sweat," "second read,"
  "seventy-two," "72 calls," "ten cents," "for mom," or
  two-language-only list. Frame grabs: 70s shows the Sources
  section on the app card ([1]–[6], ending with the CMS-10123
  rule citation); 115s panel 4, exactly two hands; 145s split
  still running with the deadline line carrying its [6]
  citation; 170s end card "288 live calls · $0.2886". Full
  decode scan clean. Runtime 172.49s. One known placeholder
  discrepancy: the synthesized narration track still says "27
  cents" at 2:23 — it was synthesized before the final run
  landed at $0.2886. The canonical script now reads twenty-nine
  cents, the end card carries the exact figure, and DK's own
  recording (from the updated script) resolves the audio.
- Panel 4 hand correction (Dec 2, later): the panel 4 inherited from
  v2 — the Dec 1 standalone fix — still carried the v6 sheet's extra
  hand pressed on the head (three hands total). The close segment's
  panel-4 sub-segment (1:43.6–2:04.5) is now generated from
  `demo/panels-fixed/panel-4.png`, where only that extra hand was
  removed and the hair restored; all other art (outfit, expression,
  sweat marks, props) is byte-preserved from the standalone outside
  the edited head region. Verified in the final frames: exactly two
  hands (phone at the ear, hand on the table). Timing is
  frame-identical (5,172 frames, 172.486s).
- Beat map (final build): 0:00 title (full-frame) · 0:08 split A —
  panel 1 (the fall) | home → letter → card 01 · 0:26 split B —
  panel 2 (the chase) | notice 19: card → panel correction → Core
  flag · 0:48 split C — panel 1 detail (the phone, the papers) |
  deadline + countdown → panel confirmed · 1:14 split D — panel 5
  (bedside) | plain words ×4 → calm card · 1:33 split G — panel 3
  (the walker) | calm card · 1:44 split H — panel 4 (corrected) |
  notice 17 card → specialist corrections · 2:04 split I — panel 5
  (bedside) | next three steps · 2:19 split J — panel 6 (lanterns)
  | usage meter · 2:34 split K — panel 7 (everyone) | plain words
  ×4 → calm card · 2:47 end card (full-frame).
- Build: `demo/capture-app-screens.mjs` (headless-Chrome captures) +
  `demo/prep-splitscreen-assets.py` (panel crops + end card) +
  `demo/build-splitscreen.sh` (ffmpeg assembly; audio from
  `demo/narration-corrected.mp3` only). Verified by frame
  grabs at every beat boundary: both halves present and legible
  throughout the split sections.

## FINAL CUT — DK's own voice (Dec 2, 2026, evening; the submission cut)

- File: `demo/deadline-guardian-final.mp4` — 1920×1080, **176.59s**
  (under the 3:00 hackathon cap). Build: `demo/build-final.sh`
  (same assets and split layout as `build-splitscreen.sh`, segments
  re-timed per beat; audio from `demo/narration-dk.wav` only).
- Voice: DK's own recording — one continuous take of the canonical
  script, sent as a voice note. The earlier voice-call read's two
  defects (the "27 cents" at [2:19] and the [1:44] stumble) are NOT
  in this take: he reads "twenty-four notices, two hundred
  eighty-eight calls, twenty-nine cents," matching the end card.
- Fit method: the raw take ran 199.40s. No tempo change anywhere
  (1.00× on every beat). Every detected silence was scaled ×0.30
  (clamped 0.08–0.50s, short breaths kept), head/tail trimmed,
  giving a 175.53s edited voice track (`demo/narration-dk.wav`).
  The PICTURE was re-timed to his natural pace: each split segment
  was stretched to its beat's spoken length, and app-still crossfade
  offsets scaled by the same per-segment ratio. Beat grid of the
  final cut: 0:00 title · 0:05 Rule 1 · 0:25 the facility ·
  0:45 the app · 1:11 the cards · 1:33 Rule 3 · 1:47 Rule 4 ·
  2:06 Rule 5 · 2:23 Rule 6 · 2:37 Rule 7 · 2:49 closing line over
  the end card (which then holds ~1s in silence).
- Verified on the shipped file itself: full decode clean; a
  faster-whisper transcription of the final mp4 confirms all beats
  in order, "24 notices, 288 calls, 29 cents" at [148.4–153.3],
  and zero hits for t-shirt / sweat / second read / 72 calls /
  seventy-two / ten cents / for mom / 27 cents / 29 notices.
  Frame grabs: 68s — the app card's Sources section legible on the
  right half; 100s — split still running past 1:33 (panel 3 |
  calm card); 115s — corrected panel 4, exactly two hands;
  173s — end card (288 live calls · $0.2886).
- The placeholder cut (`deadline-guardian-splitscreen.mp4`,
  synthesized Helio narration) is untouched and remains the
  fallback.

## Narration — corrected (DK's direction, Wed Dec 2, 2026)

The canonical script is `demo/voiceover-script-final.md` (it
supersedes `demo/voiceover-script.md`). The placeholder narration
was re-synthesized in the same voice as v2 (Helio) from that script
and re-muxed onto the unchanged picture and timing grid; segment
padding, not picture cuts, absorbed the length changes. Two lines
changed against the Dec 1 narration:

- **0:08 (Rule 1)** — the first mention of the NOMNC now carries its
  full name once: "And then the notice came: the Notice of Medicare
  Non-Coverage, the NOMNC, giving us two days to discharge her. We
  weren't ready." (Earlier wording: "And then the notice came, two
  days from the NOMNC to discharge.") Later mentions stay bare
  "NOMNC."
- **1:33 (Rule 3)** — the white-t-shirt/sweating description of DK
  is OUT (it came from his book draft via the Dec 1 narration). Now:
  "Rule three: it is not about you. Nobody was watching how I
  looked. What mattered was Mom — that she looked healthy, and
  cared for." (Earlier wording: "White t-shirt, sweating. As long
  as mom looks healthy and cared for, I do not care how I look.")

Every other line, beat, timing slot, and rule reference is as the
Dec 1 narration spoke it; DK's verbatim lines (the rules' titles,
"You are not alone. Ask Caregiver…", the tagline) are unchanged.
The manga artwork was not touched. Verified by transcribing the
rebuilt track: no clothing or sweating references anywhere, the
full NOMNC name lands at 0:19–0:21, and the track ends at 2:44,
inside the grid. Runtime still 2:52 (172.49s).

## Narration — reconciled to the specialist-panel build (Dec 2, 2026, later pass)

The corrected track above still spoke four Dec 1 lines that the
Dec 2 specialist-panel build (`23aff6d`) had superseded. Those four
segments — and only those — were rewritten to the panel truth,
re-synthesized in the same Helio voice, and re-placed on the same
timing grid (speed adjustment ≤1.08 on the 0:48 and 1:14 segments;
the video stream was copied bit-for-bit). Canonical text:
`demo/voiceover-script-final.md`.

- **0:48 (The app)** — was "Ember reads it, a second read checks
  the first." Now: Ember pulls out the facts; a panel of
  specialists checks them — dates, numbers, names, rights, codes,
  plan, state — against her Core record; every correction prints
  on the card; then code, never the model, computes the deadline.
- **1:14 (The cards)** — was "in English and in Japanese… for
  Mom." Now: plain words in English, Japanese, Spanish, and
  Tagalog; the calm card is the caregiver's, to hand to their
  loved one (one number, one day, the words to say).
- **1:44 (Rule 4)** — was "the second read recovered the plan's
  name, its phone number, and the coverage date." The Dec 2 panel
  run recovered notice 17's issuer and last covered day but NOT
  its phone (the card says "not in the document"). Now: "the
  specialists recovered the plan's name and the coverage date the
  first read missed. And where the paper itself is missing
  something, the card says: not in the document. It never
  invents."
- **2:19 (Rule 6)** — was "seventy-two calls, ten cents." Now
  the panel run's numbers: twenty-four notices, two hundred
  eighty-eight calls, twenty-seven cents of the ten-dollar
  budget.

Verified by transcribing the rebuilt track end to end (57
segments): panel language at 0:48–1:13 ("A panel of specialists
checks them — dates, numbers, names, rights, codes, plan, state —
against her Core record… then code, never the model, computes the
deadline"); four languages and the caregiver's calm card at
1:14–1:33; no phone-recovery claim at 1:44 ("the specialists
recovered the plan's name and the coverage date… not in the
document, it never invents"); "288 calls, 27 cents" at 2:19; the
Rule 3 line carries no clothing or sweating references, and the
full NOMNC name lands at 0:19–0:22. No "second read," "seventy-
two," or "ten cents" anywhere. Narration ends 2:44; total runtime
172.486s, video stream bit-identical to the prior cut.
