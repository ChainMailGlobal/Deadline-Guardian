// verify-flow.mjs — the one-command offline run of the whole story:
// test notice -> mock extraction -> the specialist panel (seven mock
// Ember specialists, one per slice, checked against the family's Core
// record) -> Core checks -> word-for-word field check -> date engine ->
// action card + calm card -> four mock language specialists. No keys,
// no network, $0 spent (mock transport).
//
// This is the demo a judge can clone and run: `npm run demo`.
// Writes demo/sample-cards.md + demo/sample-calm-cards.md, the (mock,
// clearly labeled) trace files, and the Core write-back records under
// core/notices/ (mode: "mock").
//
// Run: node scripts/verify-flow.mjs [noticeIds...]   (default: all)

import { readFile, writeFile, readdir, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import { extractFields } from "../app/src/extract.js";
import { runSpecialistPanel } from "../app/src/specialists.js";
import { explainInAllLanguages } from "../app/src/explain.js";
import { matchCoreRecord, buildCoreChecks, buildCoreNoticeRecord } from "../app/src/core.js";
import { checkFields, failedChecks } from "../app/src/fieldCheck.js";
import { computeDeadlineFor, validate, zonedTimeToUtc, isISODate } from "../app/src/dateEngine.js";
import { renderCard, renderCalmCard } from "../app/src/actionCard.js";
import { SpendLedger } from "../app/src/spendLedger.js";
import { MockTransport } from "../app/src/mockTransport.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const TZ = "Pacific/Honolulu";

const noticeFiles = (await readdir(join(root, "test-notices")))
  .filter((f) => /^\d+-.*\.txt$/.test(f))
  .sort();
const FILES = {};
for (const f of noticeFiles) FILES[f.slice(0, 2)] = f;

const coreRecords = JSON.parse(await readFile(join(root, "core", "families.json"), "utf8"));
await mkdir(join(root, "core", "notices"), { recursive: true });

const ids = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(FILES);
const ledger = new SpendLedger();
const transport = new MockTransport();
const cards = [];
const calmCards = [];

for (const id of ids) {
  const text = await readFile(join(root, "test-notices", FILES[id]), "utf8");
  // Beat 1 — Ember reads.
  const { extracted, entry: entry1 } = await extractFields(text, { transport, ledger, noticeId: id });
  // The Core record for this family, matched on the extracted name.
  const coreRecord = matchCoreRecord(coreRecords, extracted);
  // Beat 2 — the specialist panel re-reads, one specialist per slice.
  const { verified, panel, entries: panelEntries } = await runSpecialistPanel(text, extracted, {
    transport,
    ledger,
    noticeId: id,
    coreRecord,
  });
  // Code: Core checks, then the word-for-word field check.
  const coreChecks = buildCoreChecks({ coreRecord, extracted: verified });
  const checks = checkFields(text, verified);
  const failed = failedChecks(checks);
  // Code computes the deadline from the panel-corrected extraction.
  const deadlineResult = computeDeadlineFor(verified, TZ);
  const flags = validate(verified, deadlineResult);
  // Evaluate the card as of the morning the notice is dated — that is when a
  // caregiver would run it. (Without this, fictional December notices are
  // judged against the real-world November clock and countdowns mislead.)
  const now = isISODate(verified.notice_date)
    ? zonedTimeToUtc(verified.notice_date, 9, 0, TZ)
    : new Date();
  // Beat 5 — four language specialists, each from the verified facts only.
  const { explanations, entries: explainEntries } = await explainInAllLanguages(
    { extracted: verified, deadlineResult, flags, failed },
    { transport, ledger, noticeId: id }
  );
  const entries = [entry1, ...panelEntries, ...explainEntries];
  const spendTotal = entries.reduce((n, e) => n + e.costUsd, 0);
  const card = renderCard({
    extracted: verified,
    deadlineResult,
    flags,
    now,
    panel,
    coreChecks,
    checks,
    explanation: explanations,
    spend: { costUsd: spendTotal, remainingUsd: ledger.remainingUsd(), capUsd: ledger.capUsd },
  });
  cards.push(`## Notice ${id} — ${FILES[id]}\n\n\`\`\`\n${card}\n\`\`\``);
  calmCards.push(
    `## Notice ${id} — ${FILES[id]}\n\n\`\`\`\n${renderCalmCard({ extracted: verified, deadlineResult })}\n\`\`\``
  );
  // Write the verified facts back into the Core as this family's record.
  await writeFile(
    join(root, "core", "notices", `${id}.json`),
    JSON.stringify(
      buildCoreNoticeRecord({
        noticeId: id,
        file: FILES[id],
        mode: transport.mode,
        verified,
        deadlineResult,
        panel,
        coreChecks,
      }),
      null,
      2
    ) + "\n"
  );
  console.log(`===== NOTICE ${id} (${FILES[id]}) =====`);
  console.log(card);
  console.log();
}

await writeFile(join(root, "trace", "mock-trace.jsonl"), ledger.toJSONL() + "\n");
await writeFile(join(root, "trace", "mock-trace.csv"), ledger.toCSV());
await writeFile(
  join(root, "demo", "sample-cards.md"),
  "# Sample action cards (mock transport, $0 spent)\n\nGenerated by `node scripts/verify-flow.mjs " +
    ids.join(" ") +
    "`.\n\n" +
    cards.join("\n\n") +
    "\n"
);
await writeFile(
  join(root, "demo", "sample-calm-cards.md"),
  "# Sample calm cards — the caregiver's calm card (mock transport, $0 spent)\n\nGenerated by `node scripts/verify-flow.mjs " +
    ids.join(" ") +
    "`.\n\n" +
    calmCards.join("\n\n") +
    "\n"
);
console.log(`Trace written: ${ledger.entries.length} call(s), total $${ledger.totalUsd().toFixed(2)} (mock).`);
