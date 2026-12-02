// dateEngine.js — deterministic Medicare NOMNC appeal-deadline math.
//
// The appeal deadline is computed by CODE, never by the model.
// Rule (NOMNC ending SNF coverage): the expedited QIO appeal must be
// requested by noon on the day before the last covered day.
//   appeal_deadline = last_covered_day - 1 calendar day, at 12:00pm
// in the notice/facility local timezone. No weekend or holiday shifting:
// a Monday last covered day means a Sunday-noon deadline.

export const NOT_IN_DOCUMENT = "not in the document";

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Parse a strict YYYY-MM-DD string into {y, m, d} or return null. */
export function parseISODate(value) {
  if (typeof value !== "string" || !ISO_DATE_RE.test(value)) return null;
  const [y, m, d] = value.split("-").map(Number);
  const probe = new Date(Date.UTC(y, m - 1, d));
  // Reject overflow dates like 2026-02-31.
  if (
    probe.getUTCFullYear() !== y ||
    probe.getUTCMonth() !== m - 1 ||
    probe.getUTCDate() !== d
  ) {
    return null;
  }
  return { y, m, d };
}

export function isISODate(value) {
  return parseISODate(value) !== null;
}

function formatISODate(y, m, d) {
  const p = (n) => String(n).padStart(2, "0");
  return `${y}-${p(m)}-${p(d)}`;
}

/** Add (or subtract) whole calendar days to a YYYY-MM-DD date. Pure calendar math. */
export function addDaysISO(isoDate, deltaDays) {
  const parsed = parseISODate(isoDate);
  if (!parsed) return null;
  const t = new Date(Date.UTC(parsed.y, parsed.m - 1, parsed.d + deltaDays));
  return formatISODate(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
}

/** Weekday name for a YYYY-MM-DD date, e.g. "Sunday". Calendar-only, TZ-safe. */
export function weekdayOfISO(isoDate) {
  const parsed = parseISODate(isoDate);
  if (!parsed) return null;
  return new Date(Date.UTC(parsed.y, parsed.m - 1, parsed.d)).toLocaleDateString(
    "en-US",
    { weekday: "long", timeZone: "UTC" }
  );
}

/** Offset (ms) of `timeZone` relative to UTC at the given UTC instant. */
function tzOffsetMs(timeZone, utcInstant) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(utcInstant);
  const v = {};
  for (const p of parts) v[p.type] = Number(p.value);
  const asUTC = Date.UTC(v.year, v.month - 1, v.day, v.hour, v.minute, v.second);
  return asUTC - Math.floor(utcInstant.getTime() / 1000) * 1000;
}

/** The UTC instant of wall-clock hh:mm on `isoDate` in `timeZone`. */
export function zonedTimeToUtc(isoDate, hour, minute, timeZone) {
  const parsed = parseISODate(isoDate);
  if (!parsed) return null;
  const guess = Date.UTC(parsed.y, parsed.m - 1, parsed.d, hour, minute);
  let utc = guess - tzOffsetMs(timeZone, new Date(guess));
  // Second pass settles DST-boundary cases.
  utc = guess - tzOffsetMs(timeZone, new Date(utc));
  return new Date(utc);
}

/**
 * computeDeadline(lastCoveredDay, timezone)
 * -> { deadline: { date, time: "12:00", timezone, instant: Date } }
 * or { deadline: null, reason } when there is no usable last covered day.
 */
export function computeDeadline(lastCoveredDay, timezone = "Pacific/Honolulu") {
  if (
    lastCoveredDay === NOT_IN_DOCUMENT ||
    lastCoveredDay === null ||
    lastCoveredDay === undefined ||
    lastCoveredDay === ""
  ) {
    return { deadline: null, reason: "no last covered day in document" };
  }
  if (!isISODate(lastCoveredDay)) {
    return {
      deadline: null,
      reason: `last covered day is not a usable date: ${JSON.stringify(lastCoveredDay)}`,
    };
  }
  const date = addDaysISO(lastCoveredDay, -1); // day before, no shifting
  return {
    deadline: {
      date,
      time: "12:00",
      timeLabel: "12:00pm noon",
      timezone,
      instant: zonedTimeToUtc(date, 12, 0, timezone),
    },
  };
}

function endOfDayDeadline(date, timezone, ruleId, ruleLabel) {
  return {
    deadline: {
      date,
      time: "23:59",
      timeLabel: "11:59pm (end of day)",
      timezone,
      instant: zonedTimeToUtc(date, 23, 59, timezone),
    },
    ruleId,
    ruleLabel,
  };
}

/**
 * computeDeadlineFor(extracted, timezone) — the deadline dispatcher.
 *
 * Every Medicare document family carries its own appeal rule; the engine
 * owns all of them and the model owns none:
 *  - NOMNC (SNF/HHA/hospice coverage ending): expedited QIO appeal by
 *    noon on the day before the last covered day.
 *  - Important Message from Medicare (hospital): request an immediate
 *    QIO review no later than the day of discharge.
 *  - Medicare Summary Notice (MSN): request a redetermination within
 *    120 days of the date printed on the notice.
 *  - Plan denial letter (Medicare Advantage): request reconsideration
 *    within 60 days of the date of the denial letter.
 * Discharge notices, care-plan letters, and anything unrecognized carry
 * no appeal deadline of their own and get none.
 *
 * Returns { deadline, ruleId, ruleLabel } or { deadline: null, reason }.
 */
export function computeDeadlineFor(extracted, timezone = "Pacific/Honolulu") {
  const type = extracted?.document_type;
  if (type === "NOMNC") {
    const r = computeDeadline(extracted.last_covered_day, timezone);
    if (!r.deadline) return r;
    return {
      ...r,
      ruleId: "nomnc_noon_day_before",
      ruleLabel: "noon on the day before the last covered day",
    };
  }
  if (type === "important_message") {
    const discharge = extracted.discharge_date;
    if (!isISODate(discharge)) {
      return {
        deadline: null,
        reason:
          discharge === NOT_IN_DOCUMENT || !discharge
            ? "no discharge date in document"
            : `discharge date is not a usable date: ${JSON.stringify(discharge)}`,
      };
    }
    return endOfDayDeadline(
      discharge,
      timezone,
      "immediate_review_by_discharge_day",
      "no later than the day of discharge"
    );
  }
  if (type === "msn") {
    if (!isISODate(extracted.notice_date)) {
      return { deadline: null, reason: "no usable notice date in document" };
    }
    return endOfDayDeadline(
      addDaysISO(extracted.notice_date, 120),
      timezone,
      "msn_redetermination_120_days",
      "within 120 days of the date on the notice"
    );
  }
  if (type === "denial_letter") {
    if (!isISODate(extracted.notice_date)) {
      return { deadline: null, reason: "no usable notice date in document" };
    }
    return endOfDayDeadline(
      addDaysISO(extracted.notice_date, 60),
      timezone,
      "plan_reconsideration_60_days",
      "within 60 days of the date of the denial letter"
    );
  }
  return {
    deadline: null,
    reason: `document type ${JSON.stringify(type ?? "unknown")} carries no appeal deadline`,
  };
}

/**
 * RULE_SOURCES — the governing-rule citation for each deadline rule,
 * keyed by ruleId. Like the deadline math itself, these strings live
 * in code, never in a model prompt: the action card cites the rule
 * from this table, so the citation cannot be invented either.
 */
export const RULE_SOURCES = {
  nomnc_noon_day_before:
    "CMS Form CMS-10123 (Notice of Medicare Non-Coverage); fast appeal to the BFCC-QIO no later than noon of the day before the termination date — Medicare.gov, Fast Appeals; 42 CFR 405.1202 / 422.626",
  immediate_review_by_discharge_day:
    "42 CFR 422.622; Medicare.gov, Fast Appeals (hospital) — request review no later than the day of discharge",
  msn_redetermination_120_days:
    "Medicare Appeals (CMS Pub. 11525); redetermination within 120 days — 42 CFR 405.942",
  plan_reconsideration_60_days:
    "42 CFR 422.582; plan reconsideration within 60 days of the notice date",
};

/** The rule-source citation for a computeDeadlineFor result, or null. */
export function ruleSourceFor(deadlineResult) {
  const id = deadlineResult?.ruleId;
  return id ? RULE_SOURCES[id] ?? null : null;
}

/**
 * countdown(deadline, now) -> { days, hours, minutes, totalMinutes, overdue }
 * `deadline` is the object returned by computeDeadline (or its .instant Date).
 */
export function countdown(deadline, now = new Date()) {
  const instant = deadline instanceof Date ? deadline : deadline?.instant;
  if (!instant) return null;
  const diffMs = instant.getTime() - now.getTime();
  const overdue = diffMs < 0;
  const totalMinutes = Math.floor(Math.abs(diffMs) / 60000);
  return {
    days: Math.floor(totalMinutes / 1440),
    hours: Math.floor((totalMinutes % 1440) / 60),
    minutes: totalMinutes % 60,
    totalMinutes: overdue ? -totalMinutes : totalMinutes,
    overdue,
  };
}

/** Hours remaining until the deadline (negative when overdue). */
export function hoursRemaining(deadline, now = new Date()) {
  const instant = deadline instanceof Date ? deadline : deadline?.instant;
  if (!instant) return null;
  return (instant.getTime() - now.getTime()) / 3600000;
}

/**
 * validate(extracted, deadlineResult) -> flags[]
 * Flags (never silent corrections):
 *  - "deadline_without_rule": a deadline exists for a document type that
 *    carries no appeal rule (only possible when computeDeadline is called
 *    directly instead of through computeDeadlineFor).
 *  - "printed_mismatch": the deadline printed on the notice disagrees with
 *    the computed deadline date. The computed rule governs; the card shows both.
 *  - "already_missed": the notice is dated after its own computed deadline.
 * A missing QIO phone is deliberately NOT an engine flag — the card layer
 * states the absence plainly.
 */
const RULED_TYPES = ["NOMNC", "important_message", "msn", "denial_letter"];

export function validate(extracted, deadlineResult) {
  const flags = [];
  const deadline = deadlineResult?.deadline ?? null;

  if (deadline && !RULED_TYPES.includes(extracted.document_type)) {
    flags.push({
      code: "deadline_without_rule",
      message:
        "A deadline was computed for a document type that carries no appeal rule. Only NOMNC, Important Message, MSN, and denial-letter documents get appeal deadlines.",
    });
  }

  if (
    deadline &&
    isISODate(extracted.appeal_deadline_printed) &&
    extracted.appeal_deadline_printed !== deadline.date
  ) {
    const rule = deadlineResult.ruleLabel ?? "the governing rule";
    flags.push({
      code: "printed_mismatch",
      message: `The notice prints an appeal deadline of ${extracted.appeal_deadline_printed}, but the rule (${rule}) gives ${deadline.date}. The computed deadline governs.`,
      printed: extracted.appeal_deadline_printed,
      computed: deadline.date,
    });
  }

  if (deadline && isISODate(extracted.notice_date)) {
    // Notice dated after the deadline date, or dated on the deadline date —
    // either way, check against the deadline instant at end of notice day:
    // the stated edge case is notice_date after the computed deadline.
    if (extracted.notice_date > deadline.date) {
      flags.push({
        code: "already_missed",
        message: `This notice is dated ${extracted.notice_date}, after its own appeal deadline of ${deadline.date} at noon. The deadline has already passed.`,
      });
    }
  }

  return flags;
}
