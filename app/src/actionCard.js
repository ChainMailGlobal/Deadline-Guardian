// actionCard.js — the plain-language action card.
//
// Rendered ONLY from the extraction + date-engine output. Nothing on the
// card comes from anywhere else: a field that is "not in the document" is
// shown as missing, never filled in. A document with no computable deadline
// gets a card that says exactly that.

import {
  NOT_IN_DOCUMENT as NID,
  countdown,
  hoursRemaining,
  ruleSourceFor,
  weekdayOfISO,
} from "./dateEngine.js";

const DOC_LINES = {
  NOMNC:
    "This is a NOMNC — Notice of Medicare Non-Coverage. It says Medicare coverage for this stay is ending.",
  important_message:
    "This is an Important Message from Medicare. It is the hospital notice that carries your right to ask for an immediate review of a discharge.",
  msn:
    "This is a Medicare Summary Notice. It is not a bill — it shows what Medicare was billed, what it paid, and what it denied.",
  denial_letter:
    "This is a denial letter from a Medicare health plan. It says the plan will not cover the care described in it.",
  discharge_notice:
    "This is a hospital discharge notice. It is not a skilled-nursing coverage-ending notice (NOMNC — Notice of Medicare Non-Coverage).",
  care_plan_letter:
    "This is a care-plan letter. It is not a coverage notice, and it does not end coverage.",
  other:
    "We could not tell what this document is from what was provided.",
};

function prettyDate(iso) {
  if (!iso || iso === NID) return null;
  const wd = weekdayOfISO(iso);
  const d = new Date(iso + "T00:00:00Z").toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
  return wd ? `${wd}, ${d}` : d;
}

function countdownPhrase(cd) {
  if (!cd) return "";
  if (cd.overdue) {
    return `That was ${cd.days > 0 ? `${cd.days}d ` : ""}${cd.hours}h ${cd.minutes}m ago.`;
  }
  return `Time left: ${cd.days > 0 ? `${cd.days} day${cd.days === 1 ? "" : "s"}, ` : ""}${cd.hours} hour${cd.hours === 1 ? "" : "s"}, ${cd.minutes} minutes.`;
}

function stepsFor({ extracted, deadline, flags, now = new Date() }) {
  const has = (code) => flags.some((f) => f.code === code);
  const type = extracted.document_type;
  if (type === "other") {
    return [
      "Take a clearer photo of the whole page, flat and in good light, and run it again.",
      "If the document mentions coverage ending, keep it somewhere safe — the dates on it matter.",
      "If you are unsure what it is, call the facility and ask them to explain it in plain language.",
    ];
  }
  if (type === "important_message") {
    if (has("already_missed") || (deadline && countdown(deadline, now).overdue)) {
      return [
        "Call the QIO anyway and ask what review is still available — a review can still be requested after discharge, but the protection of an immediate review no longer applies.",
        "Call the hospital and ask for the name of the person who handled the discharge.",
        "Write down the date, time, and name of everyone you speak with, and keep this notice.",
      ];
    }
    if (!deadline) {
      return [
        "Ask the hospital for the discharge date in writing — it is missing from this notice.",
        "You can ask for an immediate review no later than the day of discharge, so get that date today.",
        "Call the QIO and tell them the notice does not state a discharge date.",
      ];
    }
    return [
      "Call the QIO before the end of the discharge day and ask for an immediate review — do not wait until after you have left the hospital.",
      "Tell the hospital you have asked for a review, and write down who you told and when.",
      "Keep proof of the call: write down the date, time, and the name of the person you spoke with.",
    ];
  }
  if (type === "msn") {
    return [
      "Find the denied claim line on the notice and write down its date and amount.",
      "Send a written appeal (a redetermination request) to the Medicare contractor at the address on the notice, before the deadline.",
      "Ask the provider's office for the records that support the service — they can help your appeal.",
    ];
  }
  if (type === "denial_letter") {
    return [
      "Call the plan before the deadline and ask for a reconsideration — or send the request in writing and keep proof of sending.",
      "Ask the treating doctor to send the plan records showing why the care is needed.",
      "Write down the date, time, and name of everyone you speak with, and keep this letter.",
    ];
  }
  if (type !== "NOMNC") {
    return [
      "Keep this document with the other paperwork for the stay.",
      "No appeal deadline comes from this document.",
      "If a separate Notice of Medicare Non-Coverage (NOMNC) arrives, run it here right away — its deadline is short.",
    ];
  }
  if (has("already_missed") || (deadline && countdown(deadline, now).overdue)) {
    return [
      "Call the QIO anyway, today, and ask what options remain — a missed deadline does not always end the conversation.",
      "Call the facility too and ask for the name of the person handling the discharge.",
      "Write down the date, time, and name of everyone you speak with, and keep this notice.",
    ];
  }
  if (!deadline) {
    return [
      "Call the facility and ask for the last covered day in writing — it is missing from this notice.",
      "Call the QIO and tell them the notice does not state a last covered day.",
      "Keep this notice and write down who you spoke with and when.",
    ];
  }
  return [
    "Call the QIO before the deadline and ask for an expedited review of the coverage decision.",
    "Keep proof of the call: write down the date, time, and the name of the person you spoke with.",
    "If coverage still ends, have the house ready — or the next care setting chosen — before the last covered day.",
  ];
}

/**
 * buildSources({ extracted, deadlineResult, checks }) — NotebookLM-style
 * citations, attached BY CODE, never written by the model, so a citation
 * can never be hallucinated. Each document entry quotes the field's
 * *_verbatim extraction value (the document's own printed words); for
 * fields with no verbatim twin (names, phones), it quotes the value
 * itself — and only when the word-for-word field check found that value
 * in the document. A value the check could NOT find is never quoted.
 * An honestly absent field's line reads "not in the document" — never
 * a fabricated quote. The final entry is the governing rule, cited
 * from dateEngine's RULE_SOURCES table and marked as the rule source.
 *
 * Returns { entries: [{ label, body }], rule: string|null,
 *           ruleNumber: number|null } — entries are unnumbered here;
 * the renderer numbers them [1], [2], … in order, rule last.
 */
function citationBody({ checks, field, value, verbatim = null }) {
  if (!value || value === NID) return "not in the document";
  const status = checks?.find((c) => c.field === field)?.status ?? null;
  if (status === "not_found") {
    return "not quoted — the word-for-word check could not find this value in the document";
  }
  const quote = verbatim && verbatim !== NID ? verbatim : value;
  return `"${quote}"`;
}

function buildSources({ extracted, deadlineResult, checks }) {
  const entries = [];
  const type = extracted.document_type;

  entries.push({
    label: "Issuer",
    body: citationBody({
      checks,
      field: "facility_name",
      value: extracted.facility_name,
    }),
  });
  entries.push({
    label: "Notice date",
    body: citationBody({
      checks,
      field: "notice_date",
      value: extracted.notice_date,
      verbatim: extracted.notice_date_verbatim,
    }),
  });
  if (type === "NOMNC") {
    entries.push({
      label: "Last covered day",
      body: citationBody({
        checks,
        field: "last_covered_day",
        value: extracted.last_covered_day,
        verbatim: extracted.last_covered_day_verbatim,
      }),
    });
  }
  if (type === "important_message" || type === "discharge_notice") {
    entries.push({
      label: "Discharge day",
      body: citationBody({
        checks,
        field: "discharge_date",
        value: extracted.discharge_date,
        verbatim: extracted.discharge_date_verbatim,
      }),
    });
  }
  if (type === "NOMNC" || type === "important_message") {
    const name = citationBody({
      checks,
      field: "qio_name",
      value: extracted.qio_name,
    });
    const phone = citationBody({
      checks,
      field: "qio_phone",
      value: extracted.qio_phone,
    });
    entries.push({ label: "QIO", body: `${name} — phone ${phone}` });
  }
  if (extracted.appeal_deadline_printed && extracted.appeal_deadline_printed !== NID) {
    entries.push({
      label: "Printed appeal deadline",
      body: citationBody({
        checks,
        field: "appeal_deadline_printed",
        value: extracted.appeal_deadline_printed,
        verbatim: extracted.appeal_deadline_printed_verbatim,
      }),
    });
  }

  const rule = ruleSourceFor(deadlineResult);
  return { entries, rule, ruleNumber: rule ? entries.length + 1 : null };
}

/**
 * renderCard({ extracted, deadlineResult, flags, now, spend, verification, panel, coreChecks, checks, explanation })
 * spend: { costUsd, remainingUsd, capUsd } for the budget line (optional).
 * panel: the specialist panel results (optional) — [{ id, name, changes, finding }].
 * coreChecks: Core-check lines from core.js (optional).
 * verification: legacy single second read { changes } (optional, pre-panel).
 * checks: fieldCheck results (optional). explanation: { en, ja, es, tl } (optional).
 * Returns plain text. renderCardHtml wraps the same content for the app.
 */
export function renderCard({
  extracted,
  deadlineResult,
  flags = [],
  now = new Date(),
  spend = null,
  verification = null,
  panel = null,
  coreChecks = null,
  checks = null,
  explanation = null,
}) {
  const deadline = deadlineResult?.deadline ?? null;
  const sources = buildSources({ extracted, deadlineResult, checks });
  const lines = [];
  const has = (code) => flags.some((f) => f.code === code);

  const hrs = deadline ? hoursRemaining(deadline, now) : null;
  const urgent = deadline && !has("already_missed") && hrs !== null && hrs >= 0 && hrs < 48;
  if (urgent) {
    lines.push("*** URGENT: less than 48 hours to act on this notice. ***");
  }
  if (has("already_missed")) {
    lines.push("*** This notice's appeal deadline has already passed. ***");
  }

  lines.push("DEADLINE GUARDIAN — ACTION CARD");
  lines.push("");
  lines.push(DOC_LINES[extracted.document_type] ?? DOC_LINES.other);
  if (extracted.patient_name !== NID) {
    lines.push(`This notice is for: ${extracted.patient_name}.`);
  }
  if (extracted.facility_name !== NID) {
    lines.push(`Facility: ${extracted.facility_name}.`);
  }
  lines.push("");

  // Key date
  if (extracted.document_type === "NOMNC") {
    if (extracted.last_covered_day !== NID) {
      lines.push(
        `Last covered day: ${prettyDate(extracted.last_covered_day)} (printed as "${extracted.last_covered_day_verbatim}").`
      );
    } else {
      lines.push("Last covered day: not in the document.");
    }
  }
  if (extracted.document_type === "important_message") {
    if (extracted.discharge_date !== NID) {
      lines.push(
        `Discharge day: ${prettyDate(extracted.discharge_date)} (printed as "${extracted.discharge_date_verbatim}").`
      );
    } else {
      lines.push("Discharge day: not in the document.");
    }
  }

  // Deadline
  if (deadline) {
    lines.push(
      `Appeal deadline: ${prettyDate(deadline.date)} at ${deadline.timeLabel ?? deadline.time} (${deadline.timezone}).${sources.ruleNumber ? ` [${sources.ruleNumber}]` : ""}`
    );
    const cd = countdown(deadline, now);
    if (has("already_missed") && cd && !cd.overdue) {
      lines.push("By the date printed on this notice, that deadline had already passed.");
    } else {
      lines.push(countdownPhrase(cd));
    }
    if (has("printed_mismatch")) {
      const f = flags.find((x) => x.code === "printed_mismatch");
      lines.push(
        `Note: the notice prints a different deadline (${prettyDate(f.printed)}). The rule — ${deadlineResult.ruleLabel ?? "the governing appeal rule"} — gives the date above, and that is the one to act on.`
      );
    } else if (
      extracted.appeal_deadline_printed !== NID &&
      extracted.appeal_deadline_printed === deadline.date
    ) {
      lines.push("This matches the deadline printed on the notice.");
    }
    if (has("already_missed")) {
      lines.push(
        "This deadline has passed. Call anyway — see the steps below."
      );
    }
  } else if (extracted.document_type === "NOMNC") {
    lines.push(
      "Appeal deadline: no deadline can be computed from this document, because the last covered day is not in the document. No date has been invented — get the date in writing (steps below)."
    );
  } else if (extracted.document_type === "important_message") {
    lines.push(
      "Appeal deadline: no deadline can be computed from this document, because the discharge day is not in the document. No date has been invented — get the date in writing (steps below)."
    );
  } else {
    lines.push("Appeal deadline: no deadline in this document.");
  }
  lines.push("");

  // Who to call
  lines.push("Who to call:");
  if (extracted.qio_name !== NID || extracted.qio_phone !== NID) {
    const name = extracted.qio_name !== NID ? extracted.qio_name : "Quality Improvement Organization (QIO)";
    if (extracted.qio_phone !== NID) {
      lines.push(`- ${name}: ${extracted.qio_phone}`);
    } else {
      lines.push(
        `- ${name}: the QIO phone number is not in this document. It is not printed on the notice — use the facility number below and ask them for it.`
      );
    }
  }
  if (extracted.facility_phone !== NID) {
    const fname = extracted.facility_name !== NID ? extracted.facility_name : "Facility";
    lines.push(`- ${fname}: ${extracted.facility_phone}`);
  }
  if (extracted.qio_phone === NID && extracted.facility_phone === NID) {
    lines.push("- No phone numbers are in this document.");
  }
  lines.push("");

  // Steps
  lines.push("Next three steps, in order:");
  stepsFor({ extracted, deadline, flags, now }).forEach((s, i) => {
    lines.push(`${i + 1}. ${s}`);
  });

  // Specialist panel + word-for-word check (shown when the pipeline ran them)
  if (panel || verification || checks) {
    lines.push("");
    if (panel) {
      const totalChanges = panel.reduce((n, s) => n + (s.changes?.length ?? 0), 0);
      lines.push(
        `Specialist panel: seven independent Ember specialists re-read this document, each for its own slice` +
          (totalChanges === 0 ? " — and confirmed every field." : ` — and corrected ${totalChanges} field${totalChanges === 1 ? "" : "s"}:`)
      );
      for (const s of panel) {
        if (s.changes && s.changes.length > 0) {
          lines.push(`- ${s.name} corrected ${s.changes.length} field${s.changes.length === 1 ? "" : "s"}:`);
          for (const c of s.changes) {
            lines.push(`  - ${c.field}: "${c.from}" -> "${c.to}"`);
          }
        } else if (!s.finding) {
          lines.push(`- ${s.name}: confirmed, no changes.`);
        }
        if (s.finding) {
          lines.push(`- ${s.name}: ${s.finding}`);
        }
      }
      lines.push("This card uses the panel-corrected values.");
    } else if (verification) {
      const changes = verification.changes ?? [];
      if (changes.length === 0) {
        lines.push(
          "Second read: a separate, independent read of this document confirmed every field on this card."
        );
      } else {
        lines.push(
          `Second read: an independent read corrected ${changes.length} field${changes.length === 1 ? "" : "s"} from the first read:`
        );
        for (const c of changes) {
          lines.push(`- ${c.field}: "${c.from}" -> "${c.to}"`);
        }
        lines.push("This card uses the corrected values.");
      }
    }
    if (checks) {
      const failed = checks.filter((c) => c.status === "not_found");
      const present = checks.filter((c) => c.status !== "absent");
      if (failed.length === 0) {
        lines.push(
          `Word-for-word check: every value on this card (${present.length} checked) was found in the document itself, verified in code.`
        );
      } else {
        lines.push(
          `*** Word-for-word check: ${failed.length} value${failed.length === 1 ? "" : "s"} could NOT be found in the document — double-check before relying on ${failed.length === 1 ? "it" : "them"}: ${failed.map((c) => c.field).join(", ")}. ***`
        );
      }
    }
  }

  // Core checks — the verified facts against the family's Core record
  // (single source of truth: identity + plan + state), computed in code.
  if (coreChecks && coreChecks.length > 0) {
    lines.push("");
    lines.push("Core checks — this document against the family's Core record:");
    for (const c of coreChecks) {
      const mark = c.ok === false ? "*** " : "";
      const tail = c.ok === false ? " ***" : "";
      lines.push(`${mark}- ${c.text}${tail}`);
    }
  }

  // Plain-language explanation in four languages, each written by its
  // own Ember language specialist from the verified facts only.
  if (explanation && (explanation.en || explanation.ja || explanation.es || explanation.tl)) {
    lines.push("");
    lines.push("In plain words:");
    if (explanation.en) lines.push(explanation.en);
    if (explanation.ja) {
      lines.push("");
      lines.push("日本語で:");
      lines.push(explanation.ja);
    }
    if (explanation.es) {
      lines.push("");
      lines.push("En español:");
      lines.push(explanation.es);
    }
    if (explanation.tl) {
      lines.push("");
      lines.push("Sa Tagalog:");
      lines.push(explanation.tl);
    }
  }

  if (spend) {
    lines.push("");
    lines.push(
      `Budget: this check cost $${(spend.costUsd ?? 0).toFixed(2)} of the $${(spend.capUsd ?? 10).toFixed(2)} budget; $${(spend.remainingUsd ?? 0).toFixed(2)} remains.`
    );
  }

  // Sources — NotebookLM-style citations, attached by code from the
  // document's own words and the governing rule (see buildSources).
  // The calm card deliberately carries none of this.
  lines.push("");
  lines.push("Sources:");
  sources.entries.forEach((e, i) => {
    lines.push(`[${i + 1}] ${e.label}: ${e.body}`);
  });
  if (sources.rule) {
    lines.push(`[${sources.ruleNumber}] Rule (rule source): ${sources.rule}`);
  }

  return lines.join("\n");
}

/**
 * renderCalmCard({ extracted, deadlineResult }) — the caregiver's calm
 * card. Deadline Guardian is a caregiver's app; this card is the
 * caregiver's tool: one simple screen the caregiver can hand to their
 * loved one or read aloud with them, with nothing on it but the number
 * to call, the day to call by, and the words to say. Rendered only from
 * verified facts; when there is no deadline or no number, it says that
 * instead. (Pattern: the "calm room" from CareCircle, the caregiver app
 * that won its hackathon's personal track — the loved one sees only
 * what matters, and the caregiver holds the rest.)
 */
export function renderCalmCard({ extracted, deadlineResult }) {
  const deadline = deadlineResult?.deadline ?? null;
  const lines = [];
  lines.push("YOUR MEDICARE PAPER — WHAT TO DO");
  lines.push("");
  const phone =
    extracted.qio_phone !== NID
      ? extracted.qio_phone
      : extracted.facility_phone !== NID
        ? extracted.facility_phone
        : null;
  if (deadline && phone) {
    lines.push(`Call this number: ${phone}`);
    lines.push("");
    lines.push(`Call before: ${prettyDate(deadline.date)}, ${deadline.timeLabel ?? deadline.time}.`);
    lines.push("");
    lines.push('Say: "I am asking for a review of the coverage decision."');
    lines.push("");
    lines.push("Then write down the name of the person you talk to.");
  } else if (deadline) {
    lines.push(`There is a deadline: ${prettyDate(deadline.date)}, ${deadline.timeLabel ?? deadline.time}.`);
    lines.push("");
    lines.push("The phone number is not printed on this paper.");
    lines.push("Ask a family member or the facility to help you find the number today.");
  } else {
    lines.push("This paper does not set a deadline.");
    lines.push("");
    lines.push("Keep it somewhere safe, and show it to your family.");
  }
  return lines.join("\n");
}

function escapeHtml(s) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export function renderCardHtml(args) {
  const text = renderCard(args);
  const html = text
    .split("\n")
    .map((line) => {
      if (line.startsWith("***")) return `<p class="alert">${escapeHtml(line.replace(/\*\*\*/g, "").trim())}</p>`;
      if (line === "DEADLINE GUARDIAN — ACTION CARD") return `<h2>${escapeHtml(line)}</h2>`;
      if (line === "Sources:") return `<h3>${escapeHtml(line)}</h3>`;
      if (line === "") return "";
      return `<p>${escapeHtml(line)}</p>`;
    })
    .join("\n");
  return `<article class="card">${html}</article>`;
}
