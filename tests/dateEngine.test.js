// dateEngine.test.js — the NOMNC rule and every edge case in the build plan.
// Run: node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  NOT_IN_DOCUMENT,
  parseISODate,
  addDaysISO,
  weekdayOfISO,
  computeDeadline,
  countdown,
  hoursRemaining,
  validate,
} from "../app/src/dateEngine.js";

const TZ = "Pacific/Honolulu"; // UTC-10, no DST — deterministic instants

test("happy path: last covered day Dec 4 -> deadline Dec 3 at noon", () => {
  const { deadline, reason } = computeDeadline("2026-12-04", TZ);
  assert.equal(reason, undefined);
  assert.equal(deadline.date, "2026-12-03");
  assert.equal(deadline.time, "12:00");
  assert.equal(deadline.timezone, TZ);
  // Noon Honolulu = 22:00 UTC.
  assert.equal(deadline.instant.toISOString(), "2026-12-03T22:00:00.000Z");
});

test("Monday last covered day -> Sunday noon deadline, NO shifting", () => {
  assert.equal(weekdayOfISO("2026-12-07"), "Monday");
  const { deadline } = computeDeadline("2026-12-07", TZ);
  assert.equal(deadline.date, "2026-12-06");
  assert.equal(weekdayOfISO(deadline.date), "Sunday");
  assert.equal(deadline.instant.toISOString(), "2026-12-06T22:00:00.000Z");
});

test("month boundary: last covered day Dec 1 -> deadline Nov 30", () => {
  const { deadline } = computeDeadline("2026-12-01", TZ);
  assert.equal(deadline.date, "2026-11-30");
});

test("year boundary: last covered day Jan 1 2027 -> deadline Dec 31 2026", () => {
  const { deadline } = computeDeadline("2027-01-01", TZ);
  assert.equal(deadline.date, "2026-12-31");
});

test("missing last covered day -> no deadline, stated reason", () => {
  for (const missing of [NOT_IN_DOCUMENT, null, undefined, ""]) {
    const result = computeDeadline(missing, TZ);
    assert.equal(result.deadline, null);
    assert.equal(result.reason, "no last covered day in document");
  }
});

test("invalid last covered day -> no deadline, no invented date", () => {
  for (const bad of ["December 4, 2026", "2026-13-01", "2026-02-31", "12/04/2026"]) {
    const result = computeDeadline(bad, TZ);
    assert.equal(result.deadline, null, bad);
    assert.match(result.reason, /not a usable date/);
  }
});

test("parseISODate rejects overflow and loose formats", () => {
  assert.equal(parseISODate("2026-02-31"), null);
  assert.equal(parseISODate("2026-2-4"), null);
  assert.deepEqual(parseISODate("2026-12-04"), { y: 2026, m: 12, d: 4 });
});

test("addDaysISO crosses months both directions", () => {
  assert.equal(addDaysISO("2026-11-30", 1), "2026-12-01");
  assert.equal(addDaysISO("2026-12-01", -1), "2026-11-30");
  assert.equal(addDaysISO("not a date", 1), null);
});

test("countdown: future deadline breaks into days/hours/minutes", () => {
  const { deadline } = computeDeadline("2026-12-04", TZ); // Dec 3 22:00Z
  const now = new Date("2026-12-01T10:00:00.000Z"); // 2d 12h before
  const cd = countdown(deadline, now);
  assert.equal(cd.overdue, false);
  assert.equal(cd.days, 2);
  assert.equal(cd.hours, 12);
  assert.equal(cd.minutes, 0);
});

test("countdown: overdue deadline is flagged overdue with magnitude", () => {
  const { deadline } = computeDeadline("2026-12-03", TZ); // Dec 2 22:00Z
  const now = new Date("2026-12-05T22:00:00.000Z"); // exactly 3 days late
  const cd = countdown(deadline, now);
  assert.equal(cd.overdue, true);
  assert.equal(cd.days, 3);
  assert.ok(cd.totalMinutes < 0);
  assert.ok(hoursRemaining(deadline, now) < 0);
});

test("short stay: deadline lands under 48 hours from the notice date", () => {
  // Notice 11: notice Dec 6, last covered Dec 8 -> deadline Dec 7 noon HST.
  const { deadline } = computeDeadline("2026-12-08", TZ);
  assert.equal(deadline.date, "2026-12-07");
  const atNotice = new Date("2026-12-06T10:00:00.000Z"); // Dec 5 24:00 HST ~ notice morning
  const hrs = hoursRemaining(deadline, new Date("2026-12-06T22:00:00.000Z"));
  assert.ok(hrs > 0 && hrs < 48, `expected <48h, got ${hrs}`);
  assert.ok(atNotice < deadline.instant);
});

test("validate: printed deadline matching the rule -> no flags", () => {
  const extracted = {
    document_type: "NOMNC",
    notice_date: "2026-11-30",
    appeal_deadline_printed: "2026-12-03",
  };
  const result = computeDeadline("2026-12-04", TZ);
  assert.deepEqual(validate(extracted, result), []);
});

test("validate: printed deadline on the last covered day itself -> mismatch flagged", () => {
  // Notice 5: printed Dec 4 5:00pm; rule gives Dec 3 noon.
  const extracted = {
    document_type: "NOMNC",
    notice_date: "2026-11-28",
    appeal_deadline_printed: "2026-12-04",
  };
  const result = computeDeadline("2026-12-04", TZ);
  const flags = validate(extracted, result);
  assert.equal(flags.length, 1);
  assert.equal(flags[0].code, "printed_mismatch");
  assert.equal(flags[0].computed, "2026-12-03");
  assert.equal(flags[0].printed, "2026-12-04");
});

test("validate: notice dated after its own deadline -> already missed", () => {
  // Notice 8: notice Dec 5, last covered Dec 3 -> deadline Dec 2 noon.
  const extracted = {
    document_type: "NOMNC",
    notice_date: "2026-12-05",
    appeal_deadline_printed: NOT_IN_DOCUMENT,
  };
  const result = computeDeadline("2026-12-03", TZ);
  const flags = validate(extracted, result);
  assert.ok(flags.some((f) => f.code === "already_missed"));
});

test("validate: deadline attached to a document type with no rule is an error flag", () => {
  const extracted = {
    document_type: "care_plan_letter",
    notice_date: "2026-12-01",
    appeal_deadline_printed: NOT_IN_DOCUMENT,
  };
  const result = computeDeadline("2026-12-04", TZ); // wrongly requested
  const flags = validate(extracted, result);
  assert.ok(flags.some((f) => f.code === "deadline_without_rule"));
});

test("validate: missing QIO phone is NOT an engine flag (card layer states it)", () => {
  const extracted = {
    document_type: "NOMNC",
    notice_date: "2026-12-02",
    appeal_deadline_printed: NOT_IN_DOCUMENT,
    qio_phone: NOT_IN_DOCUMENT,
  };
  const result = computeDeadline("2026-12-09", TZ);
  assert.deepEqual(validate(extracted, result), []);
});

test("validate: no deadline at all -> no flags", () => {
  const extracted = {
    document_type: "NOMNC",
    notice_date: "2026-12-01",
    appeal_deadline_printed: NOT_IN_DOCUMENT,
  };
  const result = computeDeadline(NOT_IN_DOCUMENT, TZ);
  assert.deepEqual(validate(extracted, result), []);
});
