// fieldCheck.js — the deterministic verbatim checker.
//
// Pattern credit: this is the "@pillbox" move from CareCircle, the
// caregiver app that won its hackathon's personal track — the model
// reads, then CODE checks the reading against the source, word for word.
//
// After extraction, every critical value is re-checked against the
// document text in code — no model involved. A date counts only if the
// exact wording the extractor claims was printed actually appears in the
// document. A phone counts only if its digit sequence appears. A name
// counts only if it appears (case and spacing normalized). A value that
// cannot be found is FLAGGED on the card, never silently trusted — and a
// field the extractor honestly reported as absent is not a failure.

import { NOT_IN_DOCUMENT } from "./dateEngine.js";

function normalizeText(s) {
  return String(s ?? "")
    .toLowerCase()
    .replace(/[\s\u00a0]+/g, " ")
    .trim();
}

function digitsOnly(s) {
  return String(s ?? "").replace(/\D/g, "");
}

function appearsVerbatim(documentText, claimed) {
  if (!claimed || claimed === NOT_IN_DOCUMENT) return false;
  return normalizeText(documentText).includes(normalizeText(claimed));
}

function checkDate(documentText, extracted, dateField, verbatimField) {
  const value = extracted[dateField];
  if (!value || value === NOT_IN_DOCUMENT) {
    return { field: dateField, status: "absent" };
  }
  // The extractor's own claimed printed wording must appear in the source.
  if (appearsVerbatim(documentText, extracted[verbatimField])) {
    return { field: dateField, status: "found", via: verbatimField };
  }
  // Fallback: the ISO string itself printed in the document.
  if (String(documentText).includes(value)) {
    return { field: dateField, status: "found", via: "iso" };
  }
  return {
    field: dateField,
    status: "not_found",
    detail: `The date ${value} (claimed printed as "${extracted[verbatimField]}") could not be found word-for-word in the document.`,
  };
}

function checkPhone(documentText, extracted, field) {
  const value = extracted[field];
  if (!value || value === NOT_IN_DOCUMENT) return { field, status: "absent" };
  const docDigits = digitsOnly(documentText);
  const phoneDigits = digitsOnly(value);
  if (phoneDigits.length >= 7 && docDigits.includes(phoneDigits)) {
    return { field, status: "found", via: "digits" };
  }
  return {
    field,
    status: "not_found",
    detail: `The phone number ${value} could not be found in the document.`,
  };
}

function checkText(documentText, extracted, field) {
  const value = extracted[field];
  if (!value || value === NOT_IN_DOCUMENT) return { field, status: "absent" };
  if (appearsVerbatim(documentText, value)) return { field, status: "found", via: "verbatim" };
  return {
    field,
    status: "not_found",
    detail: `"${value}" could not be found word-for-word in the document.`,
  };
}

/**
 * checkFields(documentText, extracted) -> checks[]
 * One entry per critical field: status "found" | "not_found" | "absent".
 */
export function checkFields(documentText, extracted) {
  return [
    checkDate(documentText, extracted, "notice_date", "notice_date_verbatim"),
    checkDate(documentText, extracted, "last_covered_day", "last_covered_day_verbatim"),
    checkDate(documentText, extracted, "discharge_date", "discharge_date_verbatim"),
    checkDate(documentText, extracted, "appeal_deadline_printed", "appeal_deadline_printed_verbatim"),
    checkPhone(documentText, extracted, "qio_phone"),
    checkPhone(documentText, extracted, "facility_phone"),
    checkText(documentText, extracted, "patient_name"),
    checkText(documentText, extracted, "facility_name"),
    checkText(documentText, extracted, "qio_name"),
  ];
}

/** The subset of checks a caregiver should be warned about. */
export function failedChecks(checks) {
  return checks.filter((c) => c.status === "not_found");
}
