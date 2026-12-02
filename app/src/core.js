// core.js — the Core: the family's single source of truth, in code.
//
// The Guardian does not work from the document alone. Before the panel
// runs, the pipeline loads the family's Core record (core/families.json):
// beneficiary identity, enrolled plan (name + type), state of residence,
// and the QIO of record. The Identity, Medicare plan, and State
// specialists validate the document against that record, and the
// deterministic Core checks below print the results on the card as
// Core-check lines. A document that disagrees with the family's own
// record is flagged — never silently reconciled.
//
// All records in this demo are fictional, consistent with the notices.

import { NOT_IN_DOCUMENT } from "./dateEngine.js";

const NID = NOT_IN_DOCUMENT;

function normalizeName(s) {
  return String(s ?? "")
    .toLowerCase()
    .replace(/[\s ]+/g, " ")
    .trim();
}

function digitsOnly(s) {
  return String(s ?? "").replace(/\D/g, "");
}

/**
 * Find the Core record for a document, by the extracted beneficiary name.
 * Returns the record or null (no name in the document, or no match).
 */
export function matchCoreRecord(records, extracted) {
  if (!Array.isArray(records) || !extracted) return null;
  const name = extracted.patient_name;
  if (!name || name === NID) return null;
  const wanted = normalizeName(name);
  return records.find((r) => normalizeName(r.beneficiary_name) === wanted) ?? null;
}

/**
 * Deterministic Core checks: verified extraction vs the Core record.
 * Returns [{ specialist, ok, text }] — ok is true (match), false
 * (discrepancy), or null (nothing to check). Lines print on the card
 * under "Core checks", attributed to the specialist that owns the slice.
 */
export function buildCoreChecks({ coreRecord, extracted }) {
  if (!coreRecord) {
    return [
      {
        specialist: "identity",
        ok: null,
        text: "No family Core record matched this document — the panel worked from the document alone, and nothing was assumed.",
      },
    ];
  }
  const lines = [];

  // Identity specialist: the person on the paper is the person on record.
  if (extracted.patient_name !== NID) {
    const match = normalizeName(extracted.patient_name) === normalizeName(coreRecord.beneficiary_name);
    lines.push({
      specialist: "identity",
      ok: match,
      text: match
        ? `Identity: the document names ${extracted.patient_name}, matching the family's Core record.`
        : `Identity: the document names "${extracted.patient_name}" but the Core record says "${coreRecord.beneficiary_name}" — check which is right before acting.`,
    });
  }

  // Medicare plan checker: the enrolled plan of record.
  if (extracted.document_type === "denial_letter" && extracted.facility_name !== NID) {
    const match = normalizeName(extracted.facility_name) === normalizeName(coreRecord.plan_name);
    lines.push({
      specialist: "plan",
      ok: match,
      text: match
        ? `Plan: the letter is from ${extracted.facility_name}, the plan on the Core record (${coreRecord.plan_type}) — the reconsideration path on the card is that plan's path.`
        : `Plan: the letter is from "${extracted.facility_name}" but the Core record's enrolled plan is "${coreRecord.plan_name}" (${coreRecord.plan_type}) — check the enrollment before appealing.`,
    });
  } else {
    lines.push({
      specialist: "plan",
      ok: true,
      text: `Plan: the Core record shows ${coreRecord.beneficiary_name} enrolled in ${coreRecord.plan_name} (${coreRecord.plan_type}); no plan reconsideration arises from this document — the path on the card stands.`,
    });
  }

  // State checker: the QIO on the paper is the QIO of record for the state.
  if (extracted.qio_name !== NID || extracted.qio_phone !== NID) {
    const nameOk =
      extracted.qio_name === NID ||
      normalizeName(extracted.qio_name) === normalizeName(coreRecord.qio_name);
    const phoneOk =
      extracted.qio_phone === NID ||
      digitsOnly(extracted.qio_phone) === digitsOnly(coreRecord.qio_phone);
    const ok = nameOk && phoneOk;
    lines.push({
      specialist: "state",
      ok,
      text: ok
        ? `State: the Core record's state is ${coreRecord.state}; the QIO on this document (${coreRecord.qio_name}, ${coreRecord.qio_phone}) is the QIO of record for ${coreRecord.state}. State help: ${coreRecord.ship_name}, ${coreRecord.ship_phone}.`
        : `State: the QIO on this document does not match the Core record for ${coreRecord.state} (of record: ${coreRecord.qio_name}, ${coreRecord.qio_phone}) — verify the number before calling. State help: ${coreRecord.ship_name}, ${coreRecord.ship_phone}.`,
    });
  } else {
    lines.push({
      specialist: "state",
      ok: null,
      text: `State: this document names no QIO. The Core record for ${coreRecord.state} lists ${coreRecord.qio_name}, ${coreRecord.qio_phone}. State help: ${coreRecord.ship_name}, ${coreRecord.ship_phone}.`,
    });
  }

  return lines;
}

/** The write-back record stored in the Core for one processed notice. */
export function buildCoreNoticeRecord({
  noticeId,
  file = "",
  mode = "",
  verified,
  deadlineResult,
  panel = [],
  coreChecks = [],
}) {
  const corrections = [];
  for (const s of panel) {
    for (const c of s.changes ?? []) {
      corrections.push({ specialist: s.name, field: c.field, from: c.from, to: c.to });
    }
  }
  return {
    notice_id: noticeId,
    file,
    mode,
    beneficiary: verified?.patient_name ?? NID,
    document_type: verified?.document_type ?? "other",
    verified_facts: verified ?? {},
    deadline: deadlineResult?.deadline ?? null,
    deadline_rule: deadlineResult?.ruleLabel ?? null,
    panel_corrections: corrections,
    panel_findings: panel
      .filter((s) => s.finding)
      .map((s) => ({ specialist: s.name, finding: s.finding })),
    core_checks: coreChecks.map((c) => ({ specialist: c.specialist, ok: c.ok, text: c.text })),
  };
}
