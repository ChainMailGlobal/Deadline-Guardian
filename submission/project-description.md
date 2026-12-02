# Deadline Guardian — project description (submission)

**The scene.** On June 28, 2026, my 83-year-old mother had a fall —
subcranial bleeding. The emergency room, then a skilled nursing
facility. When her coverage was terminated, everything rode on one
dense administrative form, a Notice of Medicare Non-Coverage (NOMNC), and
buried in it was an appeal deadline most families never see: the
expedited appeal must reach the Quality Improvement Organization by
**noon on the day before the last covered day**. Our notice gave us
two days from the NOMNC to discharge. We weren't ready. The people we
relied on — the facility, the social worker — were ignorant, or
untruthful, or greedy: they missed their own deadlines and failed to
do what they were required to do. We were relying on them to give us
the information; in hindsight we found out they were both lying and
ignorant. We almost missed the deadline to
appeal. We had to chase down the Medicare plan provider ourselves to
get an extension — five days. We still weren't ready, but at least we
had more time. Deadline Guardian exists so no family has to learn it
the way we did: nobody watches the deadlines for the family, so the
family needs its own guardian.

My family is one of 63 million Americans providing ongoing care to an
adult or a child with a medical condition or disability (AARP and the
National Alliance for Caregiving, *Caregiving in the United States
2025*). And every Medicare skilled-nursing discharge produces a NOMNC
like the ones in this corpus — the documents this app reads arrive in
millions of family mailboxes and discharge packets every year.

**The empty chair.** We mapped the family-caregiver field in a full
competitive teardown — Neela, KeepMD, LaruCare, ianacare, Wellthy, the
human navigator services. Every one of them stores paperwork or
answers questions; not one reads the NOMNC or tracks its appeal
deadline for the family. One tool outside that field does read a
NOMNC: CaseWhy Appeals, an appeals desk built for advocates and
facilities working cases, with one-off consumer cases too. It is not
a caregiver's guardian. It does not pair the reading with an
independent specialist panel whose corrections print on the card and
a word-for-word check in code, plain words in four languages —
English, Japanese, Spanish, and Tagalog/Filipino — a caregiver's calm
card, and the family Core, her single source of truth and identity,
starting at day zero. That family's chair is still empty. That is
why this exists.

**The two things.** If this work does only two things, they are these.
First, get the elder **identified and verified before the crisis** —
because without that verification, every appeal and every piece of
correspondence runs by postal mail and takes **three to six months**;
with it, everything happens online, at the speed the appeal clock
actually runs. Second, make sure the family **understands the NOMNC,
their rights, and the appeal** — ready *before* the notice lands and
after it, not blindsided either time. Everything in this project, and
in the larger Setchan AI build behind it, serves one of those two
things.

**The design rule: AI reads. Code checks. People decide.** Muse Ember is
the only reader in the pipeline. Deterministic code computes every
deadline and re-checks every value. The card the family gets is a
proposal — a person makes the call. Remove Ember and the Guardian is a
blank form; remove the code and it is a chatbot guessing at dates.

**What it does.** A caregiver pastes or photographs a Medicare document.
Ember reads it under a strict schema in which every field is either
verbatim from the document or the exact string "not in the document" —
missing is a first-class answer, and a date is never invented. Then a
panel of seven Ember specialists re-reads the document, each for one
slice only — dates, numbers digit-by-digit, identity, appeal rights,
any printed Medicare codes, the plan and its appeal path, and the
state's QIO and help lines — checking names, plan, and state contacts
against the family's own Core record (below). Every correction is
printed on the card under its specialist's name, and any disagreement
with the Core prints as a Core-check line. Deterministic code then
re-checks each critical value against the
document word-for-word (dates by their printed wording, phone numbers by
digit sequence) and computes the deadline under the governing rule for
that document family — the engine holds four: NOMNC (noon, day before
the last covered day, no weekend/holiday shifting), Important Message
from Medicare (immediate review no later than the discharge day),
Medicare Summary Notice (redetermination within 120 days), and plan
denial letters (reconsideration within 60 days). Finally, four language
specialists each write a plain-language explanation from the verified
facts only — English, Japanese, Spanish, and Tagalog, each from the
facts and never from another language's text; Japanese matters in my
family, where care happens in both languages. The
family gets two surfaces: a precise action card (what it is, the
deadline, a countdown, who to call, the next three steps) and the
caregiver's calm card — one number, one day, the words to say, ready to
hand to or read with their loved one.

The action card ends with citations — NotebookLM-style, except attached
by code, never written by the model, so they cannot be invented. Each
numbered source quotes the document's own printed words for the field it
supports (the issuer, the notice date, the last covered day, the QIO's
name and number, any deadline the notice itself prints), quoted only
where the word-for-word check found that value in the document; a field
the document does not contain cites "not in the document" instead of a
quote. The last citation is the governing CMS rule itself — for a NOMNC,
CMS Form CMS-10123 and 42 CFR 405.1202 / 422.626 — and the deadline line
on the card carries that citation's number. The calm card deliberately
carries none: citations belong to the caregiver's working card, not to
the one simple screen handed to a loved one.

**Built entirely with Muse Ember, proven live.** The full pipeline ran
against the real muse-ember-1.0 API over a corpus of 24 fictional
notices (288 calls: one extraction, seven specialists, and four
language specialists per notice) for a total of
$0.2886; the committed trace (trace/prompt-token-trace.csv) logs every
call's tokens and cost, and the app hard-stops at $9.00 of the $10 budget
in code. The live runs earned their keep: the first surfaced a real
Ember behavior — reasoning tokens consuming the output cap — which I
diagnosed with a one-word probe call and fixed by raising the cap and
reporting finish_reason, and the live model caught an error in my own test
fixture (notice 11's printed deadline, which my canned data had wrong).
In the final panel run, the specialists corrected seven fields across
four notices: on a plan denial letter, the Dates specialist recovered the
last covered day the first read had missed and the Identity specialist
recovered the issuing plan's name — each correction shown on the card
under its specialist's name — and on notice 19, the Core check flagged
that neither QIO number printed in the document — its header and its
body disagree with each other — matches the QIO number in the family's
own record: verify before calling.
The corpus deliberately includes
the bad cases: a notice with no last covered day (no deadline is
invented), a notice delivered after its deadline passed (the card says
so, and says "call anyway"), a deadline that falls on Christmas Day
(the rule does not move), stapled packets where the operative document
must win, and an electricity bill, which is honestly classified "other."

**Honest limits.** Fictional data only — no real patient information
anywhere. The Guardian never files anything; it reads, checks, computes,
and explains, and the family acts. One document at a time; the four
rule families above are the scope.

**Why Ember is the feature.** At frontier-model prices, a tool like this
cannot be free for the families who need it most. At Ember's unit cost,
a family's notice costs a fraction of a cent — the entire 24-notice
development corpus cost twenty-nine cents. The arithmetic is what makes "free
for every caregiver" a plan instead of a slogan. Deadline Guardian is
the deadline core of a larger day-zero caregiver navigator (Setchan AI):
the guide you never knew you needed, until you need it. In Setchan, the
core is the family's single source of truth — not just the Medicare
rules, but the elder's identity itself: Social Security, the VA,
Medicare, her HMSA plan, her numbers and IDs, all tied to the phone in
her name that she verifies herself on. This submission already runs on
a first version of that Core: one record per family — identity, plan,
state, QIO — that the specialists check every document against, because
the Core's truth is grounded in the documents and the governing rules,
never in a facility's say-so. The Core also carries her authorizations:
she is the root grantor who designates who may act for her — a POA
holder, an authorized speaker, the rules her children share — each
instrument tracked against the agency it unlocks, because no single
paper opens every door.

**Why not the alternatives I actually use.** I run a local Qwen download
myself, and I keep my mother's paperwork in NotebookLM — I know both
well, and neither can be this product. A local model puts the install,
the hardware, and the trust on a family in crisis, and a small local
reader is exactly where a buried date gets misread: the failure this
product exists to prevent. NotebookLM is a sandbox for chatting with
documents — it will summarize a notice, but it will not compute a
deadline in code, check its own reading word-for-word, run a panel of
independent specialist checks, or hand back an auditable card with a
token trace; the conversation is the product there, and the family's
papers sit in someone else's sandbox. Ember is an API: a strong reader
behind a strict schema, callable a dozen times per document — the
extraction, seven specialist checks, four language passes — every call
logged. The reader is replaceable; the discipline around it is the
product.

**Pass it forward.** The seventh rule of my caregiver book is "You are
not alone," and it cuts both ways: ask for help, and be the help. If
you know a family with an aging parent, give them this *before* the
fall — not after. The verification, the designations, the Core itself
are pre-work: done while everyone is calm, they take an afternoon;
chased during a crisis, they take months you do not have. My family
learned the deadline rules from inside the emergency. The point of
this project is that the next family doesn't have to.

**About the builder.** I am a solo founder and a full-time caregiver,
building this because my family needed it. I had been a Pro/Max Claude
Code subscriber; I am now all in on Muse. Deadline Guardian was
designed, built, tested, and run end-to-end with Muse and Muse
Ember — including this submission's demo, which is the manga of my own
caregiver book, narrated rule by rule, with the app's real screens
working inside it.
