// main.js — wiring only: pick/paste a notice -> Ember reads -> a panel
// of seven Ember specialists re-reads, one per slice, against the
// family's Core record -> code checks word-for-word and computes the
// deadline -> four Ember language specialists explain -> action card +
// the caregiver's calm card.
//
// This is the same pipeline as scripts/live-flow.mjs, in the browser.
// It runs against the MockTransport by default (offline demo, zero
// spend); swap in LiveEmberTransport and the identical flow runs
// against the real Muse Ember API — nothing else changes. The product's
// AI is Muse Ember only, whichever transport is active.
//
// "AI reads. Code checks. People decide."

import { extractFields } from "./extract.js";
import { runSpecialistPanel } from "./specialists.js";
import { explainInAllLanguages } from "./explain.js";
import { matchCoreRecord, buildCoreChecks } from "./core.js";
import { checkFields, failedChecks } from "./fieldCheck.js";
import { computeDeadlineFor, validate, zonedTimeToUtc, isISODate } from "./dateEngine.js";
import { renderCardHtml, renderCalmCard } from "./actionCard.js";
import { SpendLedger } from "./spendLedger.js";
import { MockTransport } from "./mockTransport.js";

const NOTICE_TIMEZONE = "Pacific/Honolulu"; // notices in the test set are Hawaii facilities
const NOTICE_FILES = {
  "01": "01-clean-nomnc.txt",
  "02": "02-nomnc-monday-last-covered-day.txt",
  "03": "03-nomnc-missing-last-covered-day.txt",
  "04": "04-nomnc-missing-qio-phone.txt",
  "05": "05-nomnc-printed-deadline-wrong.txt",
  "06": "06-care-plan-letter.txt",
  "07": "07-discharge-notice-hospital.txt",
  "08": "08-nomnc-already-late.txt",
  "09": "09-nomnc-dates-in-words.txt",
  "10": "10-nomnc-two-facilities.txt",
  "11": "11-nomnc-short-stay-urgent.txt",
  "12": "12-unreadable-photo.txt",
  "13": "13-im-clean.txt",
  "14": "14-im-already-discharged.txt",
  "15": "15-im-missing-discharge-date.txt",
  "16": "16-msn-denied-claim.txt",
  "17": "17-denial-letter-plan.txt",
  "18": "18-nomnc-hospice.txt",
  "19": "19-nomnc-phone-conflict.txt",
  "20": "20-nomnc-japanese-note.txt",
  "21": "21-discharge-packet-with-im.txt",
  "22": "22-nomnc-holiday-deadline.txt",
  "23": "23-care-plan-with-nomnc.txt",
  "24": "24-other-electric-bill.txt",
};

const ledger = new SpendLedger();
const transport = new MockTransport();

const $ = (id) => document.getElementById(id);

function escapeHtml(s) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function renderCalmHtml(args) {
  const html = renderCalmCard(args)
    .split("\n")
    .map((line) => (line === "" ? "" : `<p>${escapeHtml(line)}</p>`))
    .join("\n");
  return `<article class="card calm">${html}</article>`;
}

function updateMeter(entries) {
  const last = entries?.[entries.length - 1];
  const totalTokens = (entries ?? []).reduce((n, e) => n + e.promptTokens + e.completionTokens, 0);
  $("meter").textContent =
    `Budget: $${ledger.totalUsd().toFixed(2)} spent of $${ledger.capUsd.toFixed(2)} ` +
    `(hard stop at $${ledger.hardStopUsd.toFixed(2)}). ` +
    (last
      ? `This notice took ${entries.length} Ember checks (${last.mode} mode): ${totalTokens} tokens, ` +
        `$${entries.reduce((n, e) => n + e.costUsd, 0).toFixed(2)}.`
      : "");
}

let coreRecords = [];
async function loadCore() {
  try {
    const res = await fetch("../../core/families.json");
    if (res.ok) coreRecords = await res.json();
  } catch {
    coreRecords = []; // no Core available: the panel works from the document alone
  }
}

async function runFlow(noticeId, documentText) {
  // Beat 1 — Ember reads.
  const { extracted, entry: entry1 } = await extractFields(documentText, {
    transport,
    ledger,
    noticeId,
    estimatedCostUsd: 0.01,
  });
  // The Core record for this family, matched on the extracted name.
  const coreRecord = matchCoreRecord(coreRecords, extracted);
  // Beat 2 — the specialist panel re-reads, one specialist per slice.
  const { verified, panel, entries: panelEntries } = await runSpecialistPanel(documentText, extracted, {
    transport,
    ledger,
    noticeId,
    coreRecord,
    estimatedCostUsd: 0.01,
  });
  // Code: Core checks, then the word-for-word field check.
  const coreChecks = buildCoreChecks({ coreRecord, extracted: verified });
  const checks = checkFields(documentText, verified);
  const failed = failedChecks(checks);
  // Code computes the deadline from the panel-corrected extraction.
  const deadlineResult = computeDeadlineFor(verified, NOTICE_TIMEZONE);
  const flags = validate(verified, deadlineResult);
  const now = isISODate(verified.notice_date)
    ? zonedTimeToUtc(verified.notice_date, 9, 0, NOTICE_TIMEZONE)
    : new Date();
  // Beat 5 — four language specialists, each from the verified facts only.
  const { explanations, entries: explainEntries } = await explainInAllLanguages(
    { extracted: verified, deadlineResult, flags, failed },
    { transport, ledger, noticeId, estimatedCostUsd: 0.01 }
  );
  const entries = [entry1, ...panelEntries, ...explainEntries];
  const spendTotal = entries.reduce((n, e) => n + e.costUsd, 0);
  $("output").innerHTML =
    renderCardHtml({
      extracted: verified,
      deadlineResult,
      flags,
      now,
      panel,
      coreChecks,
      checks,
      explanation: explanations,
      spend: {
        costUsd: spendTotal,
        remainingUsd: ledger.remainingUsd(),
        capUsd: ledger.capUsd,
      },
    }) + renderCalmHtml({ extracted: verified, deadlineResult });
  updateMeter(entries);
}

async function loadAndRun(id) {
  const res = await fetch(`../../test-notices/${NOTICE_FILES[id]}`);
  const text = await res.text();
  $("notice-text").value = text;
  await runFlow(id, text);
}

async function init() {
  await loadCore();
  const select = $("notice-select");
  for (const [id, file] of Object.entries(NOTICE_FILES)) {
    const opt = document.createElement("option");
    opt.value = id;
    opt.textContent = `Notice ${id} — ${file.replace(/^\d+-/, "").replace(/\.txt$/, "").replace(/-/g, " ")}`;
    select.appendChild(opt);
  }
  select.addEventListener("change", async () => {
    if (select.value) await loadAndRun(select.value);
  });
  $("run-paste").addEventListener("click", async () => {
    const text = $("notice-text").value.trim();
    if (!text) return;
    // Pasted text has no known notice id; the mock transport answers with
    // the honest all-"not in the document" extraction for unknown input.
    await runFlow(select.value || "", text);
  });
  updateMeter(null);
  // Deep link for demos and walkthroughs: app/?notice=19 runs that notice.
  const wanted = new URLSearchParams(location.search).get("notice");
  if (wanted && NOTICE_FILES[wanted]) {
    select.value = wanted;
    await loadAndRun(wanted);
  }
}

init();
