// verify.js — the independent Ember verification pass.
//
// Doctrine: an AI that generates content will happily certify its own
// work, so the second read is a SEPARATE call with a verifier's brief —
// re-read the document, field by field, and correct the first extraction
// wherever the document disagrees with it. Code then diffs the two reads
// and reports every correction on the card. Nothing is silently changed.
//
// The deadline is always computed from the VERIFIED extraction.

import { EXTRACTION_FIELDS, parseExtraction } from "./extract.js";

export const VERIFICATION_MARKER = "INDEPENDENT VERIFICATION PASS";

export function buildVerificationPrompt(documentText, extracted) {
  return [
    VERIFICATION_MARKER + ".",
    "You are an independent verifier. Another reader extracted fields from the Medicare document below and produced the JSON shown. Your job is to catch their mistakes.",
    "Re-read the document yourself, field by field. For each field, confirm the extracted value or replace it with the correct one.",
    'Return ONLY the corrected JSON object — no prose, no markdown fences. Same fields, same rules: every value verbatim from the document or the exact string "not in the document". Never guess or infer.',
    "Pay special attention to phone numbers (digit by digit), dates, and which facility issued the document when more than one is named.",
    "",
    "--- FIRST EXTRACTION (may contain errors) ---",
    JSON.stringify(extracted, null, 2),
    "",
    "--- DOCUMENT ---",
    documentText,
    "--- END DOCUMENT ---",
    "",
    "Return the corrected JSON object now.",
  ].join("\n");
}

/** Diff two extractions -> [{field, from, to}] for every field that changed. */
export function diffExtractions(before, after) {
  const changes = [];
  for (const field of EXTRACTION_FIELDS) {
    if (before[field] !== after[field]) {
      changes.push({ field, from: before[field], to: after[field] });
    }
  }
  return changes;
}

/**
 * Run the verification pass over a first extraction.
 * @returns {Promise<{verified: object, changes: Array, entry: object}>}
 */
export async function verifyExtraction(
  documentText,
  extracted,
  { transport, ledger, noticeId = "", estimatedCostUsd = 0 } = {}
) {
  if (!transport || typeof transport.extract !== "function") {
    throw new Error("verifyExtraction requires a transport with extract().");
  }
  if (!ledger || typeof ledger.record !== "function") {
    throw new Error("verifyExtraction requires a spend ledger.");
  }
  ledger.assertCanSpend(estimatedCostUsd);

  const prompt = buildVerificationPrompt(documentText, extracted);
  const result = await transport.extract({ prompt, noticeId, documentText, phase: "verify" });
  const verified = parseExtraction(result.text);
  const changes = diffExtractions(extracted, verified);
  const entry = ledger.record({
    noticeId: noticeId ? `${noticeId}:verify` : "verify",
    mode: transport.mode ?? "live",
    model: transport.model ?? "muse-ember",
    promptTokens: result.promptTokens ?? 0,
    completionTokens: result.completionTokens ?? 0,
    costUsd: result.costUsd ?? 0,
  });
  return { verified, changes, entry };
}
