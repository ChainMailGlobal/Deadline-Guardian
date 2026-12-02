# Deadline Guardian — 3-minute demo video script

> Updated Dec 2, 2026 to the specialist-panel build: a panel of
> specialists checks every document, explanations run in four
> languages (English, Japanese, Spanish, Tagalog), the calm card is
> the **caregiver's** card, and the live run of record is 288 Ember
> calls / $0.2737. The canonical narration for the manga and
> split-screen cuts is `demo/voiceover-script-final.md`.

All documents shown are the fictional test notices in `test-notices/`.
Total runtime 3:00. On-screen text in [brackets]. Everything DK says is
written to be read plainly, kitchen-table voice — no hype. The beats are
ordered the way the winning caregiver app at Flip the Switch ordered
theirs: a real scene first, the refusal and the bad cases on camera, and
the human — never the AI — making the decision at the end.

---

## 0:00–0:25 — The scene (DK on camera)

DK: "When my mom's skilled-nursing coverage was terminated, the notice
that decided everything was a dense form written for administrators.
Buried in it was a deadline: appeal by noon the day before the last
covered day — or the coverage ends and the bill is yours. Families miss
that deadline because nobody tells them it's there. I know, because I
almost did. This is Deadline Guardian."

[On screen: a NOMNC (Notice of Medicare Non-Coverage), the deadline line lost in the middle of the page.]

## 0:25–1:10 — The happy path (notice 01)

DK (voiceover, screen recording): "A caregiver photographs the notice —
or pastes it — and Deadline Guardian reads it. Ember extracts the fields
under a strict schema, and a panel of specialists checks them against
the family's Core record. Then code — not the model — computes the
deadline from the Medicare rule."

[On screen: the action card — "Appeal deadline: Thursday, December 3,
2026 at 12:00pm noon," the countdown, the QIO number, three steps.]

DK: "One card. What this document is. The exact deadline, with a
countdown. Who to call. The next three steps, in order. AI reads. Code
checks. People decide."

## 1:10–1:50 — The specialists catch what the first read missed (notice 17)

DK: "But a single read can miss things — so a panel of specialists
checks every document, each one owning a single slice: dates, numbers,
names, rights, codes, the plan, the state. On this denial letter, the
first read missed who sent it and the last covered day."

[On screen: the card's specialist lines — the Dates and Identity
specialists' corrections printed under their names, IslandCare
Advantage recovered.]

DK: "The specialists found them, and the card shows every correction —
nothing is silently changed. Then code checks each value against the
document word for word. If a value can't be found in the paper, the card
says so. It never just trusts the model."

## 1:50–2:20 — The honesty test (notice 03)

DK: "And when the paper itself is missing the date — this notice never
states the last covered day — a careless tool would guess."

[On screen: "Last covered day: not in the document." / "No deadline can
be computed from this document."]

DK: "'Not in the document' is an answer. No invented date. The card
tells you what to do instead: get the date in writing, then call. In my
family's case, a wrong date would have been worse than no date — it
would have cost us the appeal."

## 2:20–2:45 — For the family, in their language (notice 20 + calm card)

DK: "Every card also explains itself in plain words — in English,
Japanese, Spanish, and Tagalog, because care happens in the family's
own language."

[On screen: the plain-words section, then the calm card — one screen:
the number, the day, the words to say.]

DK: "And this is the caregiver's calm card — the screen I can hand to
my loved one. One screen. The number to call. The day to call by. The
words to say. Nothing else."

## 2:45–3:00 — The arithmetic, and the close (DK on camera)

[On screen: the trace file — 288 live Ember calls, $0.2737 total.]

DK: "The full run — twenty-four notices, two hundred eighty-eight live
Ember calls — cost twenty-seven cents of the ten-dollar budget. Every
call is logged, and the app hard-stops at nine dollars, in code. At
Ember's cost, this can be free for every family that needs it. Deadline
Guardian: the caregiver guide you never knew you needed — until you
need it."

[On screen: project name + repo URL.]

---

### Shooting notes

- The live cards are already generated (`demo/sample-cards-live.md`,
  `demo/sample-calm-cards-live.md`) — the screen recording can walk
  those, with the trace open beside them. The app's offline demo
  (`npm run demo`) shows the same pipeline live.
- Keep the notice text legible in frame; judges must be able to see
  that the extracted dates match the document.
- Do not show any real document, name, or number at any point —
  fictional notices only, start to finish.
