// spendLedger.js — per-call token/cost log with a hard stop.
//
// The hackathon cap is $10 TOTAL Meta Model API spend (development, testing,
// and the submitted project). The app hard-stops at $9.00: past that point it
// refuses to make further model calls. Every call — live or mock — is logged.
// Mock calls are recorded with mode "mock" and cost $0.00 so the trace can
// never masquerade as real Ember usage.

export const BUDGET_CAP_USD = 10.0;
export const HARD_STOP_USD = 9.0;

export class BudgetStopError extends Error {
  constructor(message) {
    super(message);
    this.name = "BudgetStopError";
  }
}

export class SpendLedger {
  constructor({ capUsd = BUDGET_CAP_USD, hardStopUsd = HARD_STOP_USD } = {}) {
    this.capUsd = capUsd;
    this.hardStopUsd = hardStopUsd;
    this.entries = [];
  }

  totalUsd() {
    return this.entries.reduce((sum, e) => sum + (e.costUsd || 0), 0);
  }

  remainingUsd() {
    return Math.max(0, this.capUsd - this.totalUsd());
  }

  /**
   * Refuse a call before it happens when the running total is already at the
   * hard stop, or when a known estimate would push it past the stop.
   */
  assertCanSpend(estimatedCostUsd = 0) {
    const total = this.totalUsd();
    if (total >= this.hardStopUsd) {
      throw new BudgetStopError(
        `Budget hard stop: $${total.toFixed(2)} already spent of the $${this.capUsd.toFixed(2)} cap (stop at $${this.hardStopUsd.toFixed(2)}). No further model calls.`
      );
    }
    if (estimatedCostUsd > 0 && total + estimatedCostUsd > this.hardStopUsd) {
      throw new BudgetStopError(
        `Budget hard stop: this call (est. $${estimatedCostUsd.toFixed(2)}) would bring spend to $${(total + estimatedCostUsd).toFixed(2)}, past the $${this.hardStopUsd.toFixed(2)} stop.`
      );
    }
  }

  record({
    timestamp = new Date().toISOString(),
    noticeId = "",
    mode = "live", // "live" (Ember) | "mock" (offline demo transport)
    model = "muse-ember",
    promptTokens = 0,
    completionTokens = 0,
    costUsd = 0,
  }) {
    const entry = {
      timestamp,
      noticeId,
      mode,
      model,
      promptTokens,
      completionTokens,
      costUsd,
      runningTotalUsd: this.totalUsd() + (costUsd || 0),
    };
    this.entries.push(entry);
    return entry;
  }

  toJSONL() {
    return this.entries.map((e) => JSON.stringify(e)).join("\n");
  }

  /** CSV in the submission trace format (trace/prompt-token-trace.csv). */
  toCSV() {
    const header =
      "timestamp,notice_id,mode,model,prompt_tokens,completion_tokens,cost_usd,running_total_usd";
    const rows = this.entries.map((e) =>
      [
        e.timestamp,
        e.noticeId,
        e.mode,
        e.model,
        e.promptTokens,
        e.completionTokens,
        (e.costUsd || 0).toFixed(4),
        e.runningTotalUsd.toFixed(4),
      ].join(",")
    );
    return [header, ...rows].join("\n") + "\n";
  }

  static fromJSONL(text) {
    const ledger = new SpendLedger();
    for (const line of text.split("\n")) {
      if (!line.trim()) continue;
      const e = JSON.parse(line);
      ledger.entries.push(e);
    }
    return ledger;
  }
}
