// pipeline.test.js — the expanded pipeline: deadline dispatcher for the
// new document families, the deterministic field checker, the Ember
// verification pass, the bilingual explainer, and the calm card.

import { test } from "node:test";
import assert from "node:assert/strict";

import { computeDeadlineFor, NOT_IN_DOCUMENT } from "../app/src/dateEngine.js";
import { checkFields, failedChecks } from "../app/src/fieldCheck.js";
import { verifyExtraction, diffExtractions } from "../app/src/verify.js";
import { parseExplanation, explainInAllLanguages, LANGUAGES } from "../app/src/explain.js";
import { renderCalmCard } from "../app/src/actionCard.js";
import { SpendLedger } from "../app/src/spendLedger.js";
import { MockTransport, CANNED_EXTRACTIONS } from "../app/src/mockTransport.js";

const TZ = "Pacific/Honolulu";
const NID = NOT_IN_DOCUMENT;

function baseExtracted(overrides) {
  return {
    document_type: "other",
    notice_date: NID,
    notice_date_verbatim: NID,
    facility_name: NID,
    facility_phone: NID,
    patient_name: NID,
    last_covered_day: NID,
    last_covered_day_verbatim: NID,
    discharge_date: NID,
    discharge_date_verbatim: NID,
    appeal_deadline_printed: NID,
    appeal_deadline_printed_verbatim: NID,
    qio_name: NID,
    qio_phone: NID,
    appeal_instructions_verbatim: NID,
    ...overrides,
  };
}

test("dispatcher: NOMNC keeps the noon-day-before rule", () => {
  const r = computeDeadlineFor(
    baseExtracted({ document_type: "NOMNC", last_covered_day: "2026-12-04" }),
    TZ
  );
  assert.equal(r.deadline.date, "2026-12-03");
  assert.equal(r.deadline.time, "12:00");
  assert.equal(r.ruleId, "nomnc_noon_day_before");
});

test("dispatcher: Important Message deadline is the discharge day itself", () => {
  const r = computeDeadlineFor(
    baseExtracted({ document_type: "important_message", discharge_date: "2026-12-05" }),
    TZ
  );
  assert.equal(r.deadline.date, "2026-12-05");
  assert.equal(r.deadline.time, "23:59");
});

test("dispatcher: Important Message without a discharge date gets no deadline", () => {
  const r = computeDeadlineFor(baseExtracted({ document_type: "important_message" }), TZ);
  assert.equal(r.deadline, null);
  assert.match(r.reason, /no discharge date/);
});

test("dispatcher: MSN deadline is notice date + 120 days", () => {
  const r = computeDeadlineFor(
    baseExtracted({ document_type: "msn", notice_date: "2026-12-01" }),
    TZ
  );
  assert.equal(r.deadline.date, "2027-03-31");
});

test("dispatcher: denial letter deadline is letter date + 60 days", () => {
  const r = computeDeadlineFor(
    baseExtracted({ document_type: "denial_letter", notice_date: "2026-12-02" }),
    TZ
  );
  assert.equal(r.deadline.date, "2027-01-31");
});

test("dispatcher: care-plan letters and bills get no deadline", () => {
  for (const t of ["care_plan_letter", "discharge_notice", "other"]) {
    const r = computeDeadlineFor(baseExtracted({ document_type: t }), TZ);
    assert.equal(r.deadline, null);
  }
});

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const DOC_19 = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "..", "test-notices", "19-nomnc-phone-conflict.txt"),
  "utf8"
);

test("fieldCheck: values present verbatim are found", () => {
  const checks = checkFields(DOC_19, CANNED_EXTRACTIONS["19"]);
  const byField = Object.fromEntries(checks.map((c) => [c.field, c.status]));
  assert.equal(byField.patient_name, "found");
  assert.equal(byField.last_covered_day, "found");
  assert.equal(byField.qio_phone, "found"); // the header's number IS in the document
  assert.equal(failedChecks(checks).length, 0);
});

test("fieldCheck: an invented phone number is caught", () => {
  const bad = { ...CANNED_EXTRACTIONS["19"], qio_phone: "(808) 555-7777" };
  const checks = checkFields(DOC_19, bad);
  assert.ok(failedChecks(checks).some((c) => c.field === "qio_phone"));
});

test("fieldCheck: an invented date is caught", () => {
  const bad = {
    ...CANNED_EXTRACTIONS["19"],
    last_covered_day: "2026-12-25",
    last_covered_day_verbatim: "December 25, 2026",
  };
  const checks = checkFields(DOC_19, bad);
  assert.ok(failedChecks(checks).some((c) => c.field === "last_covered_day"));
});

test("fieldCheck: honestly absent fields are absent, not failures", () => {
  const checks = checkFields("A plain letter with no dates.", baseExtracted({}));
  assert.ok(checks.every((c) => c.status === "absent"));
  assert.equal(failedChecks(checks).length, 0);
});

test("verify: mock verifier corrects notice 19's transposed QIO phone", async () => {
  const ledger = new SpendLedger();
  const transport = new MockTransport();
  const first = CANNED_EXTRACTIONS["19"];
  const { verified, changes } = await verifyExtraction("doc", first, {
    transport,
    ledger,
    noticeId: "19",
  });
  assert.equal(verified.qio_phone, "(808) 555-0149");
  assert.deepEqual(changes, [
    { field: "qio_phone", from: "(808) 555-0194", to: "(808) 555-0149" },
  ]);
});

test("verify: a clean extraction verifies with zero changes", async () => {
  const ledger = new SpendLedger();
  const transport = new MockTransport();
  const { changes } = await verifyExtraction("doc", CANNED_EXTRACTIONS["01"], {
    transport,
    ledger,
    noticeId: "01",
  });
  assert.equal(changes.length, 0);
});

test("diffExtractions reports only changed fields", () => {
  const a = baseExtracted({ patient_name: "A" });
  const b = baseExtracted({ patient_name: "B" });
  assert.deepEqual(diffExtractions(a, b), [{ field: "patient_name", from: "A", to: "B" }]);
});

test("explain: parser splits English and Japanese on the separator", () => {
  const { en, ja } = parseExplanation("English text.\n===JAPANESE===\nJapanese text.");
  assert.equal(en, "English text.");
  assert.equal(ja, "Japanese text.");
});

test("explain: the four language specialists each return text and log at $0", async () => {
  const ledger = new SpendLedger();
  const transport = new MockTransport();
  const { explanations, entries } = await explainInAllLanguages(
    {
      extracted: CANNED_EXTRACTIONS["01"],
      deadlineResult: computeDeadlineFor(CANNED_EXTRACTIONS["01"], TZ),
      flags: [],
      failed: [],
    },
    { transport, ledger, noticeId: "01" }
  );
  assert.deepEqual(Object.keys(explanations), LANGUAGES.map((l) => l.id));
  for (const lang of LANGUAGES) {
    assert.ok(explanations[lang.id].length > 0, `${lang.id} explanation is non-empty`);
  }
  assert.equal(entries.length, 4);
  assert.ok(entries.every((e) => e.costUsd === 0));
  assert.equal(entries[0].noticeId, "01:explain:en");
  assert.equal(entries[1].noticeId, "01:explain:ja");
});

test("calm card: shows the number, the day, and the words to say", () => {
  const extracted = CANNED_EXTRACTIONS["13"];
  const calm = renderCalmCard({
    extracted,
    deadlineResult: computeDeadlineFor(extracted, TZ),
  });
  assert.match(calm, /\(808\) 555-0199/);
  assert.match(calm, /December 5, 2026/);
  assert.match(calm, /asking for a review/);
});

test("calm card: no deadline and no number is stated plainly", () => {
  const calm = renderCalmCard({
    extracted: baseExtracted({}),
    deadlineResult: { deadline: null, reason: "none" },
  });
  assert.match(calm, /does not set a deadline/);
});
