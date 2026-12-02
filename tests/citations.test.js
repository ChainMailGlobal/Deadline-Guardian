// citations.test.js — NotebookLM-style citations on the action card,
// attached by code from the document's own words and the governing
// rule. The model never writes them, so they cannot be invented:
// a field the word-for-word check cannot find is never quoted, and an
// honestly absent field cites "not in the document".

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import { computeDeadlineFor, validate, zonedTimeToUtc } from "../app/src/dateEngine.js";
import { checkFields } from "../app/src/fieldCheck.js";
import { renderCard, renderCardHtml } from "../app/src/actionCard.js";
import { CANNED_EXTRACTIONS } from "../app/src/mockTransport.js";

const TZ = "Pacific/Honolulu";
const here = dirname(fileURLToPath(import.meta.url));
const doc = (name) => readFileSync(join(here, "..", "test-notices", name), "utf8");

function cardFor(id, file) {
  const extracted = CANNED_EXTRACTIONS[id];
  const checks = checkFields(doc(file), extracted);
  const deadlineResult = computeDeadlineFor(extracted, TZ);
  const flags = validate(extracted, deadlineResult);
  const now = zonedTimeToUtc(extracted.notice_date, 9, 0, TZ);
  return renderCard({ extracted, deadlineResult, flags, now, checks });
}

function sourcesSection(card) {
  const idx = card.indexOf("Sources:");
  assert.ok(idx >= 0, "card has a Sources section");
  return card.slice(idx);
}

test("citations: a NOMNC card cites the verbatim last covered day and the CMS-10123 rule", () => {
  const card = cardFor("01", "01-clean-nomnc.txt");
  const sources = sourcesSection(card);
  // The document's own printed words, in quotes.
  assert.match(sources, /Last covered day: "December 4, 2026"/);
  assert.match(sources, /Issuer: "Sunset Gardens Care Center"/);
  assert.match(sources, /QIO: "Island Quality Review Org" — phone "\(808\) 555-0199"/);
  // The governing rule, from the code-side rule-source table.
  assert.match(sources, /Rule \(rule source\): CMS Form CMS-10123 \(Notice of Medicare Non-Coverage\)/);
  assert.match(sources, /42 CFR 405\.1202 \/ 422\.626/);
  // The deadline line on the card points at the rule citation.
  const ruleNum = Number(sources.match(/\[(\d+)\] Rule \(rule source\)/)[1]);
  assert.match(card, new RegExp(`Appeal deadline:.*\\[${ruleNum}\\]`));
  // The web app renders the same section (same renderer).
  const extracted = CANNED_EXTRACTIONS["01"];
  const html = renderCardHtml({
    extracted,
    deadlineResult: computeDeadlineFor(extracted, TZ),
    flags: [],
    now: zonedTimeToUtc(extracted.notice_date, 9, 0, TZ),
    checks: checkFields(doc("01-clean-nomnc.txt"), extracted),
  });
  assert.match(html, /<h3>Sources:<\/h3>/);
  assert.match(html, /CMS Form CMS-10123/);
});

test("citations: a missing date cites 'not in the document' and fabricates no quote", () => {
  const card = cardFor("03", "03-nomnc-missing-last-covered-day.txt");
  const sources = sourcesSection(card);
  assert.match(sources, /Last covered day: not in the document/);
  // No quoted date is attached to the missing field, and no rule
  // citation appears (no deadline could be computed).
  assert.doesNotMatch(sources, /Last covered day: "/);
  assert.doesNotMatch(sources, /Rule \(rule source\)/);
});

test("citations: numbering is sequential from [1]", () => {
  const card = cardFor("01", "01-clean-nomnc.txt");
  const sources = sourcesSection(card);
  const numbers = [...sources.matchAll(/^\[(\d+)\] /gm)].map((m) => Number(m[1]));
  assert.ok(numbers.length >= 4, "several citations are rendered");
  assert.deepEqual(numbers, numbers.map((_, i) => i + 1));
});

test("citations: a value the word-for-word check cannot find is never quoted", () => {
  const extracted = {
    ...CANNED_EXTRACTIONS["01"],
    last_covered_day: "2026-12-25",
    last_covered_day_verbatim: "December 25, 2026",
  };
  const checks = checkFields(doc("01-clean-nomnc.txt"), extracted);
  const deadlineResult = computeDeadlineFor(extracted, TZ);
  const card = renderCard({
    extracted,
    deadlineResult,
    flags: validate(extracted, deadlineResult),
    now: zonedTimeToUtc(extracted.notice_date, 9, 0, TZ),
    checks,
  });
  const sources = sourcesSection(card);
  assert.match(sources, /Last covered day: not quoted/);
  assert.doesNotMatch(sources, /"December 25, 2026"/);
});
