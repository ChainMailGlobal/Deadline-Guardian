# Deadline Guardian

A caregiver photographs or pastes a Medicare notice — and gets back **one
plain-language action card**: what this document is, the exact appeal
deadline computed from the dates inside it, the phone number to call, the
next three steps in order, a countdown to the deadline, and a plain-words
explanation in **English, Japanese, Spanish, and Tagalog**.

> **AI reads. Code checks. People decide.**
> Muse Ember is the only reader in the pipeline. Every deadline is
> computed by deterministic code, every critical value is re-checked
> against the document word-for-word in code, and the card is a proposal —
> the caregiver makes the call. Remove Ember and the Guardian is a blank
> form; remove the code and it is a chatbot guessing at dates. Neither
> half works alone.

Built solo for the **Muse Ember Hackathon** (Cerebral Valley / Meta). The
problem: when a Medicare stay's coverage is ending, the notice that decides
everything is a dense administrative form with the appeal deadline buried
inside it. Families miss these deadlines because the documents are written
for administrators, not for a tired caregiver at a kitchen table at
midnight. This project is personal: its builder lived exactly that, as the
caregiver for his 83-year-old mother after her fall — the missed-deadline
risk is not hypothetical. His family is one of 63 million Americans
providing ongoing care to an adult or a child with a medical condition or
disability (AARP/NAC, *Caregiving in the United States 2025*), and every
Medicare skilled-nursing discharge produces a NOMNC (Notice of
Medicare Non-Coverage) like the ones in the
corpus — these documents arrive in millions of family mailboxes and
discharge packets every year.

**The empty chair.** We mapped the family-caregiver field in a full
competitive teardown (researched November 2026, from the vendors' own
pages) — Neela, KeepMD, LaruCare, ianacare, Wellthy, and the human
navigator services. Every product found stores paperwork or answers
questions; not one reads the NOMNC or tracks its appeal deadline for
the family. One tool outside that field does read a NOMNC: CaseWhy
Appeals, an appeals desk built for advocates and facilities working
cases, with one-off consumer cases too. It is not a caregiver's
guardian. It does not pair the reading with an independent specialist
panel whose corrections print on the card and a word-for-word check
in code, plain words in four languages — English, Japanese, Spanish,
and Tagalog/Filipino — a caregiver's calm card, and the family Core,
her single source of truth and identity, starting at day zero. That
family's chair is still empty. That is why this exists.

## Run the whole story offline (no keys, $0)

```sh
npm run demo     # all 24 fictional notices -> action cards + calm cards
npm test         # 60 unit tests
```

The demo runs the complete pipeline against a mock transport. The live
version — same code, real Ember calls — produced the trace in `trace/`
and the cards in `demo/sample-cards-live.md`.

## The four document families, four rules — all in code

| Document | The rule the engine encodes |
|---|---|
| **NOMNC** (coverage ending: SNF, home health, hospice) | Expedited QIO appeal by **noon on the day before the last covered day** — no weekend or holiday shifting |
| **Important Message from Medicare** (hospital) | Ask for an immediate QIO review **no later than the day of discharge** |
| **Medicare Summary Notice** | File a redetermination request **within 120 days of the date on the notice** |
| **Plan denial letter** (Medicare Advantage) | Ask for reconsideration **within 60 days of the date of the letter** |

Discharge notices, care-plan letters, and anything unrecognized carry **no
deadline of their own, and get none** — the card says so plainly instead of
inventing one. If the deadline printed on a notice disagrees with the
computed rule, the card shows both and follows the rule. If the deadline
has already passed, the card says that too, and the first step becomes
"call anyway."

## The Core — the family's single source of truth

The Guardian is the first module on **the Core** (`core/`): one governed
record per family holding the beneficiary's identity, their enrolled plan
(name and type), their state, and the QIO of record — plus an
**authorization block**: the elder is the root grantor who designates who
may act for her (a POA holder, an authorized speaker, the rules her
children share), each instrument tracked against the agency it unlocks,
because no single paper opens every door. The pipeline loads the family's
Core record before it reads a document; specialists validate the document
against it, and disagreements print on the card as Core-check lines —
flagged, never silently reconciled. Verified facts from each processed
notice are written back as the Core's notice record (`core/notices/`).
All Core data in this repo is fictional.

## How it works

1. **Extract** — Muse Ember reads the document under a strict JSON schema
   (`app/src/extract.js`). Every field is a value found verbatim in the
   document or the exact string `"not in the document"`. Missing is a
   first-class answer; a value is never invented.
2. **Specialist panel** — seven Ember specialists each re-read the document
   for one slice only (`app/src/specialists.js`): **Dates**, **Numbers**
   (phones and IDs digit-by-digit), **Identity** (names, checked against
   the Core record), **Rights** (the appeal language, in the letter's own
   words), the **Medicare code checker** (any printed codes — meaning and
   consistency; "no codes in this document" when there are none), the
   **Medicare plan checker** (plan type and its appeal path, against the
   Core's enrolled plan), and the **State checker** (QIO and state help
   lines, against the Core). Every correction prints on the card under its
   specialist's name. (In the corpus, notice 19's QIO phone is transposed
   in the notice header; the Numbers specialist catches it — and the Core
   check then flags that even the corrected number differs from the QIO
   number in the family's own record.)
3. **Check** — deterministic code re-checks every critical value against
   the document word-for-word (`app/src/fieldCheck.js`): dates by their
   printed wording, phone numbers by digit sequence, names by text. A
   value that cannot be found is flagged on the card, never silently
   trusted.
4. **Compute** — the date engine (`app/src/dateEngine.js`, unit-tested)
   turns the *specialist-corrected* extraction into the deadline and
   countdown under the governing rule for that document family.
5. **Explain + render** — four language specialists (English, Japanese,
   Spanish, Tagalog) each write a plain-language explanation from the
   verified facts only — never from another language's text
   (`app/src/explain.js`) — and the card renders
   (`app/src/actionCard.js`): the precise action card for the caregiver,
   plus the **caregiver's calm card** — one number, one day, the words to
   say, ready to hand to or read with their loved one.

**Citations.** Every action card ends with a Sources section —
NotebookLM-style numbered citations, except attached **by code**, never
written by the model, so they cannot be invented. Each document citation
quotes the field's own printed wording from the extraction's verbatim
fields, and only when the word-for-word check found that value in the
document; a value the check cannot find is never quoted, and an honestly
absent field cites "not in the document". The final citation is the
governing rule itself, from a source table in the date engine (for a
NOMNC: CMS Form CMS-10123; Medicare.gov, Fast Appeals; 42 CFR 405.1202 /
422.626), and the deadline line carries its number. The calm card
deliberately carries no citations — it stays the one simple screen the
caregiver hands to their loved one.

**Ember only.** The product's AI is Muse Ember via the Meta Model API —
twelve calls per document (one extraction, seven specialists, four
language specialists), all logged. No other model is used anywhere in
the product.

## The $10 budget

All Meta Model API spend counts against a **$10 cap**. Every call is
logged to `trace/prompt-token-trace.csv` (and `.jsonl`): timestamp,
notice, phase, tokens, cost, running total. The spend ledger
(`app/src/spendLedger.js`) enforces a **hard stop at $9.00** in code: past
that point the app refuses further model calls. The full live pass over
all 24 notices — 288 Ember calls (one extraction, seven specialists, and
four language specialists per notice) — cost **$0.2886** in total (the
earlier Dec 1 pass, 72 calls, cost $0.1032; counting every live pass —
the Dec 1 pass, the first panel run, a crashed partial re-run, and this
final run — total Ember spend for the whole project is about $0.80 of
the $10 budget). At
Ember's unit cost, a family's notice costs about a cent fully verified:
free is
sustainable for the people who need this most. The arithmetic is the
feature.

## Honest limits

- **Fictional data only.** Development and the demo run against 24
  fictional notices in `test-notices/` (invented people, facilities,
  dates, and 555 phone numbers). No real patient data appears anywhere —
  not in the repo, the video, or the trace.
- **The Guardian never files anything.** It reads, checks, computes, and
  explains. The caregiver makes the call; the card says so.
- **One document at a time.** Stapled packets are handled when the
  operative document is in the text (notices 21 and 23 test exactly
  that); a phone photo still needs a readable transcription upstream.
- **Rules are the four families above.** Other letters (a Social Security
  overpayment notice, a utility bill) are honestly classified "other"
  and get no deadline.

## Pass it forward

Rule seven of the builder's caregiver book is "You are not alone," and it
cuts both ways: ask for help, and be the help. If you know a family with
an aging parent, give them this *before* the fall. The verification, the
designations, and the Core are pre-work — done while everyone is calm,
they take an afternoon; chased during a crisis, they take months a family
does not have.

## Day-zero direction (after the hackathon)

The Guardian starts at **admission (day zero)**, not at the notice: an
honest expectation map from the first day of a stay, ask-anything over
the family's own records with equal access for all siblings, local-first
so no family data leaves the device. That fuller product is the Setchan
AI direction; this submission is its deadline core, working end to end.

## Layout

```
app/index.html          the demo page
app/src/main.js         wiring: notice -> extract -> panel -> engine -> card
app/src/extract.js      strict-schema Ember extraction + prompt
app/src/specialists.js  the 7-specialist verification panel (Ember)
app/src/core.js         Core record matching + Core-check lines (code)
app/src/verify.js       legacy single-pass verifier (retained; pipeline uses the panel)
app/src/fieldCheck.js   deterministic word-for-word checker (code)
app/src/dateEngine.js   deterministic deadline math for 4 families (pure, tested)
app/src/explain.js      four-language plain-language explainers (Ember)
app/src/actionCard.js   action card + calm card renderers
app/src/spendLedger.js  per-call token/cost log, $9.00 hard stop
app/src/mockTransport.js  offline mock transport + live Ember transport
core/                   the Core: fictional family records + notice write-backs
scripts/live-flow.mjs   the full live pipeline (writes the trace)
scripts/verify-flow.mjs the offline demo pipeline (npm run demo)
tests/                  unit tests (node --test) — 60
test-notices/           the 24 fictional notices
demo/script-3min.md     the 3-minute demo video script
demo/sample-cards-live.md  cards from the live Ember pass
trace/                  prompt/token trace (csv + jsonl) + usage proof
```
