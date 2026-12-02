// panel.test.js — the specialist panel, the Core checks, and the card
// rendering for both (Dec 2, 2026 expansion).

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import { extractFields, parseExtraction } from "../app/src/extract.js";
import { SPECIALISTS, runSpecialistPanel, parseSpecialistResult } from "../app/src/specialists.js";
import { matchCoreRecord, buildCoreChecks } from "../app/src/core.js";
import { computeDeadlineFor, NOT_IN_DOCUMENT } from "../app/src/dateEngine.js";
import { renderCard } from "../app/src/actionCard.js";
import { SpendLedger } from "../app/src/spendLedger.js";
import { MockTransport, CANNED_EXTRACTIONS } from "../app/src/mockTransport.js";

const here = dirname(fileURLToPath(import.meta.url));
const TZ = "Pacific/Honolulu";
const NID = NOT_IN_DOCUMENT;
const CORE = JSON.parse(readFileSync(join(here, "..", "core", "families.json"), "utf8"));
const doc = (name) => readFileSync(join(here, "..", "test-notices", name), "utf8");

async function runMockPipeline(id, file) {
  const ledger = new SpendLedger();
  const transport = new MockTransport();
  const text = doc(file);
  const { extracted } = await extractFields(text, { transport, ledger, noticeId: id });
  const coreRecord = matchCoreRecord(CORE, extracted);
  const { verified, panel, entries } = await runSpecialistPanel(text, extracted, {
    transport,
    ledger,
    noticeId: id,
    coreRecord,
  });
  return { extracted, verified, panel, entries, coreRecord, text };
}

test("panel: seven specialists, in order, one ledger entry each", async () => {
  const { entries } = await runMockPipeline("01", "01-clean-nomnc.txt");
  assert.equal(SPECIALISTS.length, 7);
  assert.equal(entries.length, 7);
  assert.deepEqual(
    entries.map((e) => e.noticeId),
    SPECIALISTS.map((s) => `01:specialist:${s.id}`)
  );
});

test("panel: notice 19's phone correction is attributed to the Numbers specialist", async () => {
  const { verified, panel } = await runMockPipeline("19", "19-nomnc-phone-conflict.txt");
  assert.equal(verified.qio_phone, "(808) 555-0149");
  const numbers = panel.find((s) => s.id === "numbers");
  assert.deepEqual(numbers.changes, [
    { field: "qio_phone", from: "(808) 555-0194", to: "(808) 555-0149" },
  ]);
  // Nobody else touched the phone.
  for (const s of panel) {
    if (s.id !== "numbers") assert.ok(!s.changes.some((c) => c.field === "qio_phone"));
  }
});

test("panel: notice 17's missed issuer is recovered by Identity and Numbers", async () => {
  const { extracted, verified, panel } = await runMockPipeline("17", "17-denial-letter-plan.txt");
  // The mock's first read mirrors the live catch: issuer missed entirely.
  assert.equal(extracted.facility_name, NID);
  assert.equal(extracted.facility_phone, NID);
  assert.equal(verified.facility_name, "IslandCare Advantage");
  assert.equal(verified.facility_phone, "(808) 555-0100");
  const identity = panel.find((s) => s.id === "identity");
  assert.ok(identity.changes.some((c) => c.field === "facility_name" && c.to === "IslandCare Advantage"));
  const numbers = panel.find((s) => s.id === "numbers");
  assert.ok(numbers.changes.some((c) => c.field === "facility_phone" && c.to === "(808) 555-0100"));
});

test("panel: the code checker is honest when a document prints no codes", async () => {
  const { panel } = await runMockPipeline("24", "24-other-electric-bill.txt");
  const codes = panel.find((s) => s.id === "codes");
  assert.equal(codes.finding, "No codes are printed in this document.");
});

test("panel: the code checker reads the code that is printed (notice 16)", async () => {
  const { panel } = await runMockPipeline("16", "16-msn-denied-claim.txt");
  const codes = panel.find((s) => s.id === "codes");
  assert.match(codes.finding, /97110/);
});

test("panel: a clean notice verifies with zero corrections", async () => {
  const { panel } = await runMockPipeline("01", "01-clean-nomnc.txt");
  assert.equal(panel.reduce((n, s) => n + s.changes.length, 0), 0);
});

test("core: records match by beneficiary name; unknown documents match nothing", () => {
  const karen = matchCoreRecord(CORE, CANNED_EXTRACTIONS["17"]);
  assert.equal(karen.plan_name, "IslandCare Advantage");
  assert.equal(karen.plan_type, "Medicare Advantage");
  assert.equal(matchCoreRecord(CORE, CANNED_EXTRACTIONS["24"]), null);
  assert.equal(matchCoreRecord(CORE, { patient_name: NID }), null);
});

test("core checks: a matching record produces match lines", () => {
  const coreRecord = matchCoreRecord(CORE, CANNED_EXTRACTIONS["17"]);
  const lines = buildCoreChecks({ coreRecord, extracted: CANNED_EXTRACTIONS["17"] });
  assert.ok(lines.some((l) => l.specialist === "identity" && l.ok === true));
  assert.ok(lines.some((l) => l.specialist === "plan" && l.ok === true && /IslandCare Advantage/.test(l.text)));
});

test("core checks: a plan discrepancy is flagged, never reconciled", () => {
  const coreRecord = matchCoreRecord(CORE, CANNED_EXTRACTIONS["17"]);
  const wrong = { ...CANNED_EXTRACTIONS["17"], facility_name: "Some Other Plan" };
  const lines = buildCoreChecks({ coreRecord, extracted: wrong });
  const plan = lines.find((l) => l.specialist === "plan");
  assert.equal(plan.ok, false);
  assert.match(plan.text, /check the enrollment/);
});

test("core checks: no record prints the honest no-match line", () => {
  const lines = buildCoreChecks({ coreRecord: null, extracted: CANNED_EXTRACTIONS["24"] });
  assert.equal(lines.length, 1);
  assert.match(lines[0].text, /No family Core record matched/);
});

test("card: panel corrections print under the specialist's name, with Core lines and four languages", async () => {
  const { verified, panel, coreRecord, text } = await runMockPipeline("19", "19-nomnc-phone-conflict.txt");
  const coreChecks = buildCoreChecks({ coreRecord, extracted: verified });
  const card = renderCard({
    extracted: verified,
    deadlineResult: computeDeadlineFor(verified, TZ),
    flags: [],
    now: new Date("2026-12-02T09:00:00-10:00"),
    panel,
    coreChecks,
    explanation: { en: "EN text.", ja: "JA text.", es: "ES text.", tl: "TL text." },
  });
  assert.match(card, /Specialist panel: seven independent Ember specialists/);
  assert.match(card, /Numbers specialist corrected 1 field:/);
  assert.match(card, /qio_phone: "\(808\) 555-0194" -> "\(808\) 555-0149"/);
  assert.match(card, /Medicare code checker: No codes are printed in this document\./);
  assert.match(card, /Core checks — this document against the family's Core record:/);
  assert.match(card, /En español:/);
  assert.match(card, /Sa Tagalog:/);
  assert.ok(text.length > 0); // the source document was really read
});

test("panel: the deadline is computed from the panel-corrected extraction", async () => {
  // Stub transport: the first read gets the last covered day wrong; the
  // Dates specialist corrects it; the deadline must follow the correction.
  const wrong = {
    ...CANNED_EXTRACTIONS["01"],
    last_covered_day: "2026-12-10",
    last_covered_day_verbatim: "December 10, 2026",
  };
  const stub = {
    mode: "mock",
    model: "stub",
    async extract({ prompt = "" }) {
      const reply = (obj) => ({
        text: typeof obj === "string" ? obj : JSON.stringify(obj),
        promptTokens: 10,
        completionTokens: 5,
        costUsd: 0,
      });
      if (prompt.includes("SPECIALIST PANEL: dates.")) {
        return reply({
          fields: {
            notice_date: wrong.notice_date,
            notice_date_verbatim: wrong.notice_date_verbatim,
            last_covered_day: "2026-12-04",
            last_covered_day_verbatim: "December 4, 2026",
            discharge_date: NID,
            discharge_date_verbatim: NID,
            appeal_deadline_printed: wrong.appeal_deadline_printed,
            appeal_deadline_printed_verbatim: wrong.appeal_deadline_printed_verbatim,
          },
        });
      }
      if (prompt.includes("SPECIALIST PANEL:")) {
        if (prompt.includes('"finding"')) return reply({ finding: "Stub finding." });
        const m = prompt.match(/SPECIALIST PANEL: (\w+)\./);
        const spec = SPECIALISTS.find((s) => s.id === (m && m[1]));
        const fields = {};
        for (const f of spec?.fields ?? []) fields[f] = wrong[f];
        return reply({ fields });
      }
      return reply(wrong);
    },
  };
  const ledger = new SpendLedger();
  const { verified, panel } = await runSpecialistPanel("doc", parseExtraction(JSON.stringify(wrong)), {
    transport: stub,
    ledger,
    noticeId: "01",
  });
  assert.equal(verified.last_covered_day, "2026-12-04");
  assert.ok(panel.find((s) => s.id === "dates").changes.some((c) => c.field === "last_covered_day"));
  const deadline = computeDeadlineFor(verified, TZ);
  assert.equal(deadline.deadline.date, "2026-12-03"); // noon the day before Dec 4 — not Dec 9
});

test("specialist parser: field specialists read {fields}, finding specialists read {finding}", () => {
  const dates = SPECIALISTS.find((s) => s.id === "dates");
  const r1 = parseSpecialistResult('{"fields":{"notice_date":"2026-12-01"}}', dates);
  assert.equal(r1.fields.notice_date, "2026-12-01");
  assert.equal(r1.fields.last_covered_day, NID); // unreturned slice fields are honestly absent
  const codes = SPECIALISTS.find((s) => s.id === "codes");
  const r2 = parseSpecialistResult('{"finding":"No codes are printed in this document."}', codes);
  assert.equal(r2.finding, "No codes are printed in this document.");
});
