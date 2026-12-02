// explain.js — the language specialists: four Ember calls, four languages.
//
// The action card is precise; this is the part that speaks to a tired
// family caregiver at the kitchen table. Each language is its OWN
// specialist call, writing from the VERIFIED facts and the
// CODE-computed deadline only — never from another language's text, so
// no error can propagate through translation. The prompt hands the
// specialist the facts and forbids any date, number, or name that is
// not in them.
//
// English and Japanese came first — in this project's own family, care
// happens in both. Spanish and Tagalog joined the panel Dec 2, 2026:
// in Hawaii's caregiving families, those are the next two languages at
// the kitchen table.

import { NOT_IN_DOCUMENT } from "./dateEngine.js";

export const EXPLAIN_MARKER = "PLAIN-LANGUAGE EXPLANATION";
export const JAPANESE_SEPARATOR = "===JAPANESE===";

export const LANGUAGES = [
  { id: "en", name: "English", instruction: "Write the explanation in English." },
  {
    id: "ja",
    name: "Japanese",
    instruction: "Write the explanation in Japanese (やさしい日本語で、短い文で).",
  },
  {
    id: "es",
    name: "Spanish",
    instruction: "Write the explanation in Spanish (español sencillo, oraciones cortas).",
  },
  {
    id: "tl",
    name: "Tagalog",
    instruction: "Write the explanation in Tagalog (payak na Tagalog, maiikling pangungusap).",
  },
];

export function languageById(id) {
  return LANGUAGES.find((l) => l.id === id) ?? LANGUAGES[0];
}

function factsLines({ extracted, deadlineResult, flags = [], failed = [] }) {
  const facts = [];
  facts.push(`Document type: ${extracted.document_type}`);
  if (extracted.patient_name !== NOT_IN_DOCUMENT) facts.push(`Patient: ${extracted.patient_name}`);
  if (extracted.facility_name !== NOT_IN_DOCUMENT) facts.push(`Facility: ${extracted.facility_name}`);
  if (extracted.last_covered_day !== NOT_IN_DOCUMENT)
    facts.push(`Last covered day: ${extracted.last_covered_day}`);
  if (extracted.discharge_date !== NOT_IN_DOCUMENT)
    facts.push(`Discharge date: ${extracted.discharge_date}`);
  const deadline = deadlineResult?.deadline ?? null;
  if (deadline) {
    facts.push(
      `Appeal deadline (computed by rule: ${deadlineResult.ruleLabel}): ${deadline.date} at ${deadline.timeLabel}`
    );
  } else {
    facts.push("Appeal deadline: none can be computed from this document.");
  }
  if (extracted.qio_name !== NOT_IN_DOCUMENT || extracted.qio_phone !== NOT_IN_DOCUMENT) {
    facts.push(
      `Who to call: ${extracted.qio_name !== NOT_IN_DOCUMENT ? extracted.qio_name : "the Quality Improvement Organization (QIO)"}${extracted.qio_phone !== NOT_IN_DOCUMENT ? ", " + extracted.qio_phone : " (phone number not printed on the notice)"}`
    );
  }
  if (extracted.facility_phone !== NOT_IN_DOCUMENT)
    facts.push(`Facility phone: ${extracted.facility_phone}`);
  for (const f of flags) facts.push(`Warning: ${f.message}`);
  for (const c of failed)
    facts.push(`Unverified value warning: ${c.detail ?? c.field + " could not be confirmed in the document."}`);
  return facts;
}

export function buildExplainPrompt(facts, language = "en") {
  const lang = languageById(language);
  return [
    `${EXPLAIN_MARKER} (${lang.name.toUpperCase()}).`,
    "Write for a tired family caregiver who just received this paper and does not know what it means. Plain words, short sentences, warm and steady — never frightening, never falsely reassuring.",
    "Cover, in order: what this paper is; what happens if they do nothing; the single most important thing to do; who to call. Keep it under 180 words.",
    "Use ONLY the facts below. Never add a date, deadline, phone number, name, or fact that is not in the facts. If a fact is missing, say it is not on the paper.",
    lang.instruction + " Write ONLY that language — no other language, no separator lines, no headings.",
    "",
    "--- FACTS (verified extraction + code-computed deadline) ---",
    factsLines(facts).join("\n"),
    "--- END FACTS ---",
  ].join("\n");
}

/** Split a legacy combined response into { en, ja }. Kept for compatibility. */
export function parseExplanation(rawText) {
  if (typeof rawText !== "string") throw new Error("Explanation response was not text.");
  const idx = rawText.indexOf(JAPANESE_SEPARATOR);
  if (idx === -1) return { en: rawText.trim(), ja: "" };
  return {
    en: rawText.slice(0, idx).trim(),
    ja: rawText.slice(idx + JAPANESE_SEPARATOR.length).trim(),
  };
}

/** Clean one language specialist's response to plain text. */
export function parseLanguageExplanation(rawText) {
  if (typeof rawText !== "string") throw new Error("Explanation response was not text.");
  return rawText
    .trim()
    .replace(/^```(?:\w+)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();
}

/**
 * Run ONE language specialist.
 * @returns {Promise<{language: string, text: string, entry: object}>}
 */
export async function explainNotice(
  facts,
  { transport, ledger, noticeId = "", estimatedCostUsd = 0, language = "en" } = {}
) {
  if (!transport || typeof transport.extract !== "function") {
    throw new Error("explainNotice requires a transport with extract().");
  }
  if (!ledger || typeof ledger.record !== "function") {
    throw new Error("explainNotice requires a spend ledger.");
  }
  ledger.assertCanSpend(estimatedCostUsd);

  const lang = languageById(language);
  const prompt = buildExplainPrompt(facts, lang.id);
  const result = await transport.extract({
    prompt,
    noticeId,
    documentText: "",
    phase: `explain:${lang.id}`,
  });
  const text = parseLanguageExplanation(result.text);
  const entry = ledger.record({
    noticeId: noticeId ? `${noticeId}:explain:${lang.id}` : `explain:${lang.id}`,
    mode: transport.mode ?? "live",
    model: transport.model ?? "muse-ember",
    promptTokens: result.promptTokens ?? 0,
    completionTokens: result.completionTokens ?? 0,
    costUsd: result.costUsd ?? 0,
  });
  return { language: lang.id, text, entry };
}

/**
 * Run all four language specialists over the same verified facts.
 * @returns {Promise<{explanations: {en, ja, es, tl}, entries: Array}>}
 */
export async function explainInAllLanguages(facts, deps = {}) {
  const explanations = {};
  const entries = [];
  for (const lang of LANGUAGES) {
    const { text, entry } = await explainNotice(facts, { ...deps, language: lang.id });
    explanations[lang.id] = text;
    entries.push(entry);
  }
  return { explanations, entries };
}
