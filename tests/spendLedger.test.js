// spendLedger.test.js — the $10 cap and the $9.00 hard stop are code, not policy.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  SpendLedger,
  BudgetStopError,
  BUDGET_CAP_USD,
  HARD_STOP_USD,
} from "../app/src/spendLedger.js";

test("cap is $10 and hard stop is $9", () => {
  assert.equal(BUDGET_CAP_USD, 10);
  assert.equal(HARD_STOP_USD, 9);
});

test("records calls and tracks the running total", () => {
  const ledger = new SpendLedger();
  ledger.record({ noticeId: "01", mode: "live", promptTokens: 500, completionTokens: 120, costUsd: 0.31 });
  ledger.record({ noticeId: "02", mode: "live", promptTokens: 480, completionTokens: 110, costUsd: 0.29 });
  assert.equal(ledger.entries.length, 2);
  assert.ok(Math.abs(ledger.totalUsd() - 0.6) < 1e-9);
  assert.ok(Math.abs(ledger.remainingUsd() - 9.4) < 1e-9);
  assert.ok(Math.abs(ledger.entries[1].runningTotalUsd - 0.6) < 1e-9);
});

test("mock calls are logged at $0 and labeled mock", () => {
  const ledger = new SpendLedger();
  const entry = ledger.record({ noticeId: "03", mode: "mock", costUsd: 0 });
  assert.equal(entry.mode, "mock");
  assert.equal(ledger.totalUsd(), 0);
});

test("hard stop: refuses a call once $9.00 is spent", () => {
  const ledger = new SpendLedger();
  ledger.record({ noticeId: "x", mode: "live", costUsd: 9.0 });
  assert.throws(() => ledger.assertCanSpend(0), BudgetStopError);
});

test("hard stop: refuses a call whose estimate would cross $9.00", () => {
  const ledger = new SpendLedger();
  ledger.record({ noticeId: "x", mode: "live", costUsd: 8.8 });
  assert.throws(() => ledger.assertCanSpend(0.5), BudgetStopError);
  ledger.assertCanSpend(0.1); // exactly to the stop is allowed
});

test("JSONL round-trips and CSV carries the submission columns", () => {
  const ledger = new SpendLedger();
  ledger.record({ noticeId: "01", mode: "mock", promptTokens: 10, completionTokens: 5, costUsd: 0 });
  const restored = SpendLedger.fromJSONL(ledger.toJSONL());
  assert.equal(restored.entries.length, 1);
  assert.equal(restored.entries[0].noticeId, "01");
  const csv = ledger.toCSV();
  assert.match(csv, /^timestamp,notice_id,mode,model,prompt_tokens,completion_tokens,cost_usd,running_total_usd/);
  assert.match(csv, /,mock,/);
});
