// live-flow.mjs — the full flow against the REAL Muse Ember API:
// test notice -> live Ember extraction -> the specialist panel (seven
// independent Ember specialists, one per slice, checked against the
// family's Core record) -> Core checks -> deterministic word-for-word
// field check -> date engine -> action card (+ the caregiver's calm
// card) -> four Ember language specialists (EN / JA / ES / TL).
//
// "AI reads. Code checks. People decide." Ember is the only reader in
// the pipeline; every date is computed by code from the
// PANEL-CORRECTED extraction, every critical value is re-checked
// against the document in code, and the card is a proposal a person
// acts on. Twelve Ember calls per document: 1 extraction + 7
// specialists + 4 language specialists.
//
// Two ways the live calls can be made, picked automatically:
//  - EMBER_API_KEY set in the environment -> LiveEmberTransport calls
//    api.meta.ai directly with that key (the path for running off the
//    Muse VM, e.g. on DK's PC, where Muse's egress gateway is not in
//    the way). The key lives only in the caller's shell env.
//  - No key in the environment -> the Muse Ember connector helper
//    (~/workspace/custom-connectors/custom.muse-ember/bin/ember_chat.py),
//    which attaches the vault credential via Muse's surrogate
//    exchange. That path depends on Muse's egress gateway.
//
// Spend is real but tiny (Ember rate card: $0.10/1M input, $0.50/1M
// output) and the spend ledger's $9.00 hard stop gates every call.
//
// Run: node scripts/live-flow.mjs [noticeIds...]   (default: all notices)
// Writes: trace/prompt-token-trace.jsonl + .csv (the live trace),
//         demo/sample-cards-live.md, demo/sample-calm-cards-live.md,
//         core/notices/NN.json (the Core write-back, mode: "live"),
//         and a field-level diff of each panel-corrected live extraction
//         against the expected (canned) extraction.

import { readFile, writeFile, readdir, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { spawn } from "node:child_process";

import { extractFields, EXTRACTION_FIELDS } from "../app/src/extract.js";
import { runSpecialistPanel } from "../app/src/specialists.js";
import { explainInAllLanguages } from "../app/src/explain.js";
import { matchCoreRecord, buildCoreChecks, buildCoreNoticeRecord } from "../app/src/core.js";
import { checkFields, failedChecks } from "../app/src/fieldCheck.js";
import { computeDeadlineFor, validate, zonedTimeToUtc, isISODate } from "../app/src/dateEngine.js";
import { renderCard, renderCalmCard } from "../app/src/actionCard.js";
import { SpendLedger } from "../app/src/spendLedger.js";
import { CANNED_EXTRACTIONS, emberCostUsd, EMBER_MODEL_ID, LiveEmberTransport } from "../app/src/mockTransport.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
// HOME is unset on Windows; the helper path only exists on the Muse VM.
const HELPER = process.env.HOME
  ? join(process.env.HOME, "workspace/custom-connectors/custom.muse-ember/bin/ember_chat.py")
  : null;
const TZ = "Pacific/Honolulu";

class ConnectorEmberTransport {
  constructor() {
    this.mode = "live";
    this.model = EMBER_MODEL_ID;
  }

  async extract({ prompt = "" } = {}) {
    if (!HELPER) {
      throw new Error(
        "Connector helper path needs HOME set (Muse VM only). " +
          "Off-VM, set EMBER_API_KEY so the direct transport is used instead."
      );
    }
    const payload = JSON.stringify({ prompt, max_tokens: 8192, temperature: 0 });
    const { stdout, stderr, code } = await new Promise((resolve, reject) => {
      const child = spawn("python3", [HELPER], { stdio: ["pipe", "pipe", "pipe"] });
      let out = "";
      let err = "";
      child.stdout.on("data", (d) => (out += d));
      child.stderr.on("data", (d) => (err += d));
      child.on("error", reject);
      child.on("close", (c) => resolve({ stdout: out, stderr: err, code: c }));
      child.stdin.end(payload);
    });
    if (code !== 0) {
      throw new Error(`Ember connector helper failed (exit ${code}): ${stderr.slice(0, 300)}`);
    }
    const data = JSON.parse(stdout);
    const promptTokens = data.prompt_tokens ?? 0;
    const completionTokens = data.completion_tokens ?? 0;
    const cachedTokens = data.cached_tokens ?? 0;
    return {
      text: data.text,
      promptTokens,
      completionTokens,
      costUsd: emberCostUsd({ promptTokens, completionTokens, cachedTokens }),
    };
  }
}

// Discover the notice corpus: test-notices/NN-*.txt
const noticeFiles = (await readdir(join(root, "test-notices")))
  .filter((f) => /^\d+-.*\.txt$/.test(f))
  .sort();
const FILES = {};
for (const f of noticeFiles) FILES[f.slice(0, 2)] = f;

const coreRecords = JSON.parse(await readFile(join(root, "core", "families.json"), "utf8"));
await mkdir(join(root, "core", "notices"), { recursive: true });

const ids = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(FILES);
const ledger = new SpendLedger();
const directTransport = new LiveEmberTransport();
const transport = directTransport.configured ? directTransport : new ConnectorEmberTransport();
console.log(
  directTransport.configured
    ? "Transport: LIVE Ember via direct API call (key from environment)."
    : "Transport: LIVE Ember via Muse connector helper (no key in environment)."
);

const cards = [];
const calmCards = [];
const diffs = [];
let totalCorrections = 0;
let totalFailedChecks = 0;

for (const id of ids) {
  const text = await readFile(join(root, "test-notices", FILES[id]), "utf8");

  // Beat 1 — Ember reads.
  const { extracted, entry: entry1 } = await extractFields(text, {
    transport,
    ledger,
    noticeId: id,
    estimatedCostUsd: 0.01,
  });

  // The Core record for this family, matched on the extracted name.
  const coreRecord = matchCoreRecord(coreRecords, extracted);

  // Beat 2 — the specialist panel re-reads, one specialist per slice.
  const { verified, panel, entries: panelEntries } = await runSpecialistPanel(text, extracted, {
    transport,
    ledger,
    noticeId: id,
    coreRecord,
    estimatedCostUsd: 0.01,
  });
  totalCorrections += panel.reduce((n, s) => n + s.changes.length, 0);

  // Code: Core checks, then the word-for-word field check.
  const coreChecks = buildCoreChecks({ coreRecord, extracted: verified });
  const checks = checkFields(text, verified);
  const failed = failedChecks(checks);
  totalFailedChecks += failed.length;

  // Code computes the deadline from the panel-corrected extraction.
  const deadlineResult = computeDeadlineFor(verified, TZ);
  const flags = validate(verified, deadlineResult);
  const now = isISODate(verified.notice_date)
    ? zonedTimeToUtc(verified.notice_date, 9, 0, TZ)
    : new Date();

  // Beat 5 — four language specialists, each from the verified facts only.
  const { explanations, entries: explainEntries } = await explainInAllLanguages(
    { extracted: verified, deadlineResult, flags, failed },
    { transport, ledger, noticeId: id, estimatedCostUsd: 0.01 }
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

  const expected = CANNED_EXTRACTIONS[id];
  if (expected) {
    const mismatches = EXTRACTION_FIELDS.filter((f) => verified[f] !== expected[f]);
    if (mismatches.length === 0) {
      diffs.push(`Notice ${id}: MATCH (all ${EXTRACTION_FIELDS.length} fields)`);
    } else {
      diffs.push(`Notice ${id}: ${mismatches.length} field(s) differ —`);
      for (const f of mismatches) {
        diffs.push(`  ${f}: live=${JSON.stringify(verified[f])} expected=${JSON.stringify(expected[f])}`);
      }
    }
  }
}

await writeFile(join(root, "trace", "prompt-token-trace.jsonl"), ledger.toJSONL() + "\n");
await writeFile(join(root, "trace", "prompt-token-trace.csv"), ledger.toCSV());
await writeFile(
  join(root, "demo", "sample-cards-live.md"),
  "# Sample action cards (LIVE Muse Ember transport)\n\nGenerated by `node scripts/live-flow.mjs " +
    ids.join(" ") +
    "`.\n\n" +
    cards.join("\n\n") +
    "\n"
);
await writeFile(
  join(root, "demo", "sample-calm-cards-live.md"),
  "# Sample calm cards — the caregiver's calm card (LIVE Muse Ember transport)\n\nGenerated by `node scripts/live-flow.mjs " +
    ids.join(" ") +
    "`.\n\n" +
    calmCards.join("\n\n") +
    "\n"
);
console.log("===== LIVE vs EXPECTED EXTRACTION DIFF (panel-corrected extraction) =====");
console.log(diffs.join("\n"));
console.log(
  `\nSpecialist panel: ${totalCorrections} field correction(s) across ${ids.length} notice(s); ` +
    `word-for-word check failures: ${totalFailedChecks}.`
);
console.log(
  `Live trace written: ${ledger.entries.length} call(s), total $${ledger.totalUsd().toFixed(4)} (live Ember).`
);
