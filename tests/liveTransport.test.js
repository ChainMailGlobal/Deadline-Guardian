// liveTransport.test.js — LiveEmberTransport wiring, verified OFFLINE.
// Every test injects a fake fetch; no network call is made and no real API
// key is used. These tests prove the transport is ready to go live the
// moment EMBER_API_KEY exists — they never exercise the live API itself.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  LiveEmberTransport,
  emberCostUsd,
  EMBER_API_BASE_URL,
  EMBER_MODEL_ID,
} from "../app/src/mockTransport.js";
import { extractFields } from "../app/src/extract.js";
import { SpendLedger, BudgetStopError } from "../app/src/spendLedger.js";

const FAKE_KEY = "LLM_0000000000000000_faketestkey";

function okFetch(captured, usage = { prompt_tokens: 2000, completion_tokens: 300 }) {
  return async (url, opts) => {
    captured.url = url;
    captured.opts = opts;
    return {
      ok: true,
      status: 200,
      json: async () => ({
        choices: [
          {
            message: {
              content: JSON.stringify({
                document_type: "NOMNC",
                last_covered_day: "2026-12-04",
              }),
            },
          },
        ],
        usage,
      }),
    };
  };
}

test("no key -> not configured, extract refuses with the env var named", async () => {
  const t = new LiveEmberTransport({ apiKey: "" });
  assert.equal(t.configured, false);
  await assert.rejects(() => t.extract({ prompt: "x" }), /EMBER_API_KEY/);
});

test("live call shape: Meta base URL, Bearer key, Ember model, usage + cost returned", async () => {
  const captured = {};
  const t = new LiveEmberTransport({ apiKey: FAKE_KEY, fetchImpl: okFetch(captured) });
  assert.equal(t.configured, true);
  const result = await t.extract({ prompt: "extract this" });

  assert.equal(captured.url, `${EMBER_API_BASE_URL}/chat/completions`);
  assert.equal(captured.url, "https://api.meta.ai/v1/chat/completions");
  assert.equal(captured.opts.method, "POST");
  assert.equal(captured.opts.headers.Authorization, `Bearer ${FAKE_KEY}`);
  const body = JSON.parse(captured.opts.body);
  assert.equal(body.model, "muse-ember-1.0");
  assert.equal(body.model, EMBER_MODEL_ID);
  assert.equal(body.temperature, 0);
  assert.deepEqual(body.messages, [{ role: "user", content: "extract this" }]);

  assert.equal(result.promptTokens, 2000);
  assert.equal(result.completionTokens, 300);
  // 2000 in x $0.10/1M + 300 out x $0.50/1M = $0.00035
  assert.ok(Math.abs(result.costUsd - 0.00035) < 1e-9);
  const parsed = JSON.parse(result.text);
  assert.equal(parsed.document_type, "NOMNC");
});

test("empty content (reasoning ate the cap) is retried; usage sums across attempts", async () => {
  let calls = 0;
  const t = new LiveEmberTransport({
    apiKey: FAKE_KEY,
    fetchImpl: async () => {
      calls++;
      if (calls === 1) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            choices: [{ message: { content: null }, finish_reason: "length" }],
            usage: { prompt_tokens: 1000, completion_tokens: 8192 },
          }),
        };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({
          choices: [{ message: { content: "{\"document_type\":\"NOMNC\"}" }, finish_reason: "stop" }],
          usage: { prompt_tokens: 1000, completion_tokens: 300 },
        }),
      };
    },
  });
  const result = await t.extract({ prompt: "x" });
  assert.equal(calls, 2);
  assert.equal(JSON.parse(result.text).document_type, "NOMNC");
  assert.equal(result.promptTokens, 2000);
  assert.equal(result.completionTokens, 8492);
});

test("persistent empty content throws after 3 attempts, naming the finish_reason", async () => {
  let calls = 0;
  const t = new LiveEmberTransport({
    apiKey: FAKE_KEY,
    fetchImpl: async () => {
      calls++;
      return {
        ok: true,
        status: 200,
        json: async () => ({
          choices: [{ message: { content: null }, finish_reason: "length" }],
          usage: { prompt_tokens: 10, completion_tokens: 8192 },
        }),
      };
    },
  });
  await assert.rejects(() => t.extract({ prompt: "x" }), /after 3 attempts \(finish_reason: length\)/);
  assert.equal(calls, 3);
});

test("HTTP error from the API surfaces as an error, not a silent extraction", async () => {
  const t = new LiveEmberTransport({
    apiKey: FAKE_KEY,
    fetchImpl: async () => ({ ok: false, status: 401, text: async () => "unauthorized" }),
  });
  await assert.rejects(() => t.extract({ prompt: "x" }), /HTTP 401/);
});

test("cost: long-context tier (whole request) applies past 200K input tokens", () => {
  const under = emberCostUsd({ promptTokens: 200_000, completionTokens: 0 });
  assert.ok(Math.abs(under - 0.02) < 1e-9); // 200K x $0.10/1M
  const over = emberCostUsd({ promptTokens: 200_001, completionTokens: 1000 });
  // 200001 x $0.30/1M + 1000 x $1.50/1M
  assert.ok(Math.abs(over - (0.0600003 + 0.0015)) < 1e-9);
});

test("cost: cached input bills at the cached rate", () => {
  const cost = emberCostUsd({ promptTokens: 10_000, completionTokens: 0, cachedTokens: 4000 });
  // 6000 x $0.10/1M + 4000 x $0.004/1M
  assert.ok(Math.abs(cost - (0.0006 + 0.000016)) < 1e-9);
});

test("end to end: live transport + ledger records a live entry at real cost", async () => {
  const captured = {};
  const transport = new LiveEmberTransport({ apiKey: FAKE_KEY, fetchImpl: okFetch(captured) });
  const ledger = new SpendLedger();
  const { extracted, entry } = await extractFields("fictional notice text", {
    transport,
    ledger,
    noticeId: "01",
  });
  assert.equal(extracted.document_type, "NOMNC");
  assert.equal(extracted.last_covered_day, "2026-12-04");
  assert.equal(entry.mode, "live");
  assert.equal(entry.model, "muse-ember-1.0");
  assert.ok(Math.abs(entry.costUsd - 0.00035) < 1e-9);
  assert.equal(ledger.entries.length, 1);
});

test("hard stop: at $9.00 spent, the live call is refused BEFORE fetch runs", async () => {
  let fetchCalled = false;
  const transport = new LiveEmberTransport({
    apiKey: FAKE_KEY,
    fetchImpl: async () => {
      fetchCalled = true;
      throw new Error("fetch must not be called past the hard stop");
    },
  });
  const ledger = new SpendLedger();
  ledger.record({ mode: "live", costUsd: 9.0 });
  await assert.rejects(
    () => extractFields("fictional notice text", { transport, ledger, noticeId: "01" }),
    BudgetStopError
  );
  assert.equal(fetchCalled, false);
});
