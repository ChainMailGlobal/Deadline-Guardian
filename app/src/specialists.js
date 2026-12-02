// specialists.js — the specialist panel: seven independent Ember
// verifiers replace the single second read.
//
// Doctrine (DK, Dec 2, 2026): one generalist checker is weaker than a
// panel of specialists, each owning one slice. Every specialist is a
// SEPARATE Ember call with a narrow brief — re-read the document for
// its slice only, correct the running extraction for its fields only,
// and (for the finding specialists) report what its slice means. Every
// correction prints on the card under the specialist's name; nothing is
// silently changed. The deadline is always computed from the
// panel-corrected extraction.
//
//   dates    — every date and its printed wording
//   numbers  — phone/ID numbers, digit by digit
//   identity — beneficiary/facility/QIO names, checked against the Core
//   rights   — the appeal-rights language; the card's steps must match it
//   codes    — Medicare codes printed in the document (or honestly: none)
//   plan     — plan type and its appeal path, against the Core's plan
//   state    — QIO and contacts correct for the beneficiary's state

import { NOT_IN_DOCUMENT } from "./dateEngine.js";

export const PANEL_MARKER = "SPECIALIST PANEL";

export const SPECIALISTS = [
  {
    id: "dates",
    name: "Dates specialist",
    fields: [
      "notice_date",
      "notice_date_verbatim",
      "last_covered_day",
      "last_covered_day_verbatim",
      "discharge_date",
      "discharge_date_verbatim",
      "appeal_deadline_printed",
      "appeal_deadline_printed_verbatim",
    ],
    brief:
      "You own every date in the document and the exact wording each date is printed in. Dates are where families lose these fights; read them character by character, including dates written out in words.",
  },
  {
    id: "numbers",
    name: "Numbers specialist",
    fields: ["facility_phone", "qio_phone"],
    brief:
      "You own the phone numbers. Check each one digit by digit against the document. If a number appears more than once with different digits (a letterhead often disagrees with the body), the value printed in the body, where the reader is told to call, governs.",
  },
  {
    id: "identity",
    name: "Identity specialist",
    fields: ["patient_name", "facility_name", "qio_name"],
    usesCore: true,
    brief:
      "You own the names: the beneficiary, the facility or plan that issued the document, and the QIO. When more than one facility is named, the issuer is the one that sent the document. The family's Core record is provided: the document should name the same beneficiary as the Core record.",
  },
  {
    id: "rights",
    name: "Rights specialist",
    fields: ["document_type", "appeal_instructions_verbatim"],
    brief:
      "You own the appeal-rights language and the document's classification, because the family's rights depend on which document this is. Confirm the verbatim appeal instructions exactly as printed, and the document type they belong to.",
  },
  {
    id: "codes",
    name: "Medicare code checker",
    fields: [],
    finding: true,
    brief:
      "You own the Medicare codes printed in the document — procedure (CPT/HCPCS) codes, claim numbers, denial or reason codes. For each code, give its plain meaning and whether it is consistent with the reason the document states. If the document prints no codes, your finding must say exactly that no codes are printed — never invent one.",
  },
  {
    id: "plan",
    name: "Medicare plan checker",
    fields: [],
    finding: true,
    usesCore: true,
    brief:
      "You own the plan question: what kind of Medicare coverage this document comes from (Original Medicare or a Medicare Advantage plan), and whether the appeal path the document offers is the correct path for that plan type (for example: plan reconsideration for a Medicare Advantage denial; redetermination to the Medicare contractor for an Original Medicare summary notice; expedited QIO review for a NOMNC). The family's Core record states the enrolled plan — check the document against it.",
  },
  {
    id: "state",
    name: "State checker",
    fields: [],
    finding: true,
    usesCore: true,
    brief:
      "You own the state question: the QIO named in the document must be the QIO that serves the beneficiary's state (from the Core record), and where the document points to state-specific help, the state's SHIP (State Health Insurance Assistance Program) is the free help line. Report whether the document's QIO and contacts are right for that state.",
  },
];

export function specialistById(id) {
  return SPECIALISTS.find((s) => s.id === id) ?? null;
}

export function buildSpecialistPrompt(specialist, documentText, current, coreRecord) {
  const slice = {};
  for (const f of specialist.fields) slice[f] = current[f];
  const lines = [
    `${PANEL_MARKER}: ${specialist.id}.`,
    `You are the ${specialist.name} on an independent verification panel. Another reader extracted fields from the Medicare document below. Your job is to catch mistakes in YOUR slice only — ignore everything else.`,
    specialist.brief,
  ];
  if (specialist.usesCore && coreRecord) {
    lines.push(
      "",
      "--- FAMILY CORE RECORD (single source of truth) ---",
      JSON.stringify(coreRecord, null, 2),
      "--- END CORE RECORD ---"
    );
  }
  if (specialist.finding) {
    lines.push(
      'Return ONLY a JSON object of the form {"finding": "..."} — one or two plain sentences reporting what your slice shows. No prose outside the JSON, no markdown fences.',
      "Never guess: if your slice is absent from the document, the finding says so."
    );
  } else {
    lines.push(
      'Return ONLY a JSON object of the form {"fields": {...}} holding YOUR fields with their corrected values — every value verbatim from the document or the exact string "not in the document". No prose outside the JSON, no markdown fences.'
    );
  }
  lines.push(
    "",
    "--- CURRENT EXTRACTION, YOUR SLICE (may contain errors) ---",
    JSON.stringify(slice, null, 2),
    "",
    "--- DOCUMENT ---",
    documentText,
    "--- END DOCUMENT ---",
    "",
    "Return the JSON object now."
  );
  return lines.join("\n");
}

/** Parse one specialist's response. Tolerant of fences; strict about shape. */
export function parseSpecialistResult(rawText, specialist) {
  if (typeof rawText !== "string") throw new Error("Specialist response was not text.");
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");
  let obj;
  try {
    obj = JSON.parse(cleaned);
  } catch {
    throw new Error(`Specialist ${specialist.id} response was not valid JSON.`);
  }
  const fields = {};
  if (!specialist.finding && obj && typeof obj.fields === "object" && obj.fields !== null) {
    for (const f of specialist.fields) {
      const v = obj.fields[f];
      fields[f] = typeof v === "string" && v.trim() !== "" ? v : NOT_IN_DOCUMENT;
    }
  }
  const finding =
    specialist.finding && typeof obj?.finding === "string" && obj.finding.trim() !== ""
      ? obj.finding.trim()
      : null;
  return { fields, finding };
}

/**
 * Run the full panel over a first extraction.
 * Specialists run in panel order against the running extraction, so a
 * later specialist sees earlier corrections.
 * @returns {Promise<{verified: object, panel: Array, entries: Array}>}
 *   panel: [{ id, name, changes: [{field, from, to}], finding }]
 */
export async function runSpecialistPanel(
  documentText,
  extracted,
  { transport, ledger, noticeId = "", coreRecord = null, estimatedCostUsd = 0 } = {}
) {
  if (!transport || typeof transport.extract !== "function") {
    throw new Error("runSpecialistPanel requires a transport with extract().");
  }
  if (!ledger || typeof ledger.record !== "function") {
    throw new Error("runSpecialistPanel requires a spend ledger.");
  }

  let current = { ...extracted };
  const panel = [];
  const entries = [];

  for (const specialist of SPECIALISTS) {
    ledger.assertCanSpend(estimatedCostUsd);
    const prompt = buildSpecialistPrompt(specialist, documentText, current, coreRecord);
    const result = await transport.extract({
      prompt,
      noticeId,
      documentText,
      phase: `specialist:${specialist.id}`,
    });
    const { fields, finding } = parseSpecialistResult(result.text, specialist);
    const changes = [];
    for (const f of specialist.fields) {
      if (fields[f] !== undefined && fields[f] !== current[f]) {
        changes.push({ field: f, from: current[f], to: fields[f] });
        current = { ...current, [f]: fields[f] };
      }
    }
    panel.push({ id: specialist.id, name: specialist.name, changes, finding });
    entries.push(
      ledger.record({
        noticeId: noticeId ? `${noticeId}:specialist:${specialist.id}` : `specialist:${specialist.id}`,
        mode: transport.mode ?? "live",
        model: transport.model ?? "muse-ember",
        promptTokens: result.promptTokens ?? 0,
        completionTokens: result.completionTokens ?? 0,
        costUsd: result.costUsd ?? 0,
      })
    );
  }

  return { verified: current, panel, entries };
}
