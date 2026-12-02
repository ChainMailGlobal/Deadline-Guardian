// extract.js — strict-schema extraction via Muse Ember (transport-injected).
//
// Contract (02-extraction-schema.md):
//  - Ember returns ONLY a JSON object with the fields below.
//  - Every field is a value found verbatim in the document, or the exact
//    string "not in the document". Missing is a first-class answer —
//    a value is NEVER invented, inferred, or filled from context.
//  - Dates come back as ISO YYYY-MM-DD plus the verbatim printed text.
//  - One call per document, temperature 0, output capped ~400 tokens.
//  - Every call is logged to the spend ledger; the ledger's $9.00 hard
//    stop is enforced BEFORE the call is made.

import { NOT_IN_DOCUMENT } from "./dateEngine.js";

export const EXTRACTION_FIELDS = [
  "document_type",
  "notice_date",
  "notice_date_verbatim",
  "facility_name",
  "facility_phone",
  "patient_name",
  "last_covered_day",
  "last_covered_day_verbatim",
  "discharge_date",
  "discharge_date_verbatim",
  "appeal_deadline_printed",
  "appeal_deadline_printed_verbatim",
  "qio_name",
  "qio_phone",
  "appeal_instructions_verbatim",
];

export const DOCUMENT_TYPES = [
  "NOMNC",
  "important_message",
  "msn",
  "denial_letter",
  "discharge_notice",
  "care_plan_letter",
  "other",
];

export const EXTRACTION_SYSTEM_PROMPT = [
  "You extract fields from a Medicare notice into strict JSON.",
  "Return ONLY the JSON object — no prose, no markdown fences.",
  'Every field is either a value found verbatim in the document or the exact string "not in the document".',
  "Never guess, infer, or fill a field from context. If it is not printed, it is not in the document.",
  "Dates: return ISO YYYY-MM-DD in the date field and the exact printed wording in the matching _verbatim field.",
  'document_type is one of: "NOMNC" (Notice of Medicare Non-Coverage), "important_message" (Important Message from Medicare, hospital), "msn" (Medicare Summary Notice), "denial_letter" (a health plan denial letter), "discharge_notice", "care_plan_letter", "other".',
  "last_covered_day is the NOMNC's last day of coverage. discharge_date is a hospital discharge date (printed on an Important Message or discharge notice). They are different fields; fill each only when that exact date is printed.",
  'If the document is not a Medicare coverage document, document_type is "other" and every coverage field is "not in the document".',
  "Fields: " + EXTRACTION_FIELDS.join(", ") + ".",
].join("\n");

export function buildExtractionPrompt(documentText) {
  return (
    EXTRACTION_SYSTEM_PROMPT +
    "\n\n--- DOCUMENT ---\n" +
    documentText +
    "\n--- END DOCUMENT ---\n\nReturn the JSON object now."
  );
}

/** Parse a model response into a complete extraction; missing fields become "not in the document". */
export function parseExtraction(rawText) {
  if (typeof rawText !== "string") {
    throw new Error("Extraction response was not text.");
  }
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");
  let obj;
  try {
    obj = JSON.parse(cleaned);
  } catch {
    throw new Error("Extraction response was not valid JSON.");
  }
  const out = {};
  for (const field of EXTRACTION_FIELDS) {
    const v = obj[field];
    out[field] =
      typeof v === "string" && v.trim() !== "" ? v : NOT_IN_DOCUMENT;
  }
  if (!DOCUMENT_TYPES.includes(out.document_type)) {
    out.document_type = "other";
  }
  return out;
}

/**
 * Run one extraction.
 * @param {string} documentText
 * @param {{transport: object, ledger: object, noticeId?: string, estimatedCostUsd?: number}} deps
 * @returns {Promise<{extracted: object, entry: object}>} entry = ledger record
 */
export async function extractFields(
  documentText,
  { transport, ledger, noticeId = "", estimatedCostUsd = 0 } = {}
) {
  if (!transport || typeof transport.extract !== "function") {
    throw new Error("extractFields requires a transport with extract().");
  }
  if (!ledger || typeof ledger.record !== "function") {
    throw new Error("extractFields requires a spend ledger.");
  }
  // Hard stop enforced in code, before any call is made.
  ledger.assertCanSpend(estimatedCostUsd);

  const prompt = buildExtractionPrompt(documentText);
  const result = await transport.extract({ prompt, noticeId, documentText });
  const extracted = parseExtraction(result.text);
  const entry = ledger.record({
    noticeId,
    mode: transport.mode ?? "live",
    model: transport.model ?? "muse-ember",
    promptTokens: result.promptTokens ?? 0,
    completionTokens: result.completionTokens ?? 0,
    costUsd: result.costUsd ?? 0,
  });
  return { extracted, entry };
}
