// mockTransport.js — the offline transport used for development and demo.
//
// The extraction layer talks to Ember through a transport interface:
//   transport.extract({ prompt, noticeId, documentText })
//     -> Promise<{ text, promptTokens, completionTokens, costUsd }>
//
// MockTransport returns the canned extraction a correct Ember pass would
// produce for each fictional test notice. It spends $0 and makes no network
// calls, so the full flow (paste -> extract -> engine -> card) runs offline.
//
// LiveEmberTransport (bottom of this file) is the seam for the real Meta
// Model API wiring. It is fully implemented against the official Meta docs
// and activates the moment an API key is present in the EMBER_API_KEY
// environment variable (MODEL_API_KEY, the name in Meta's docs, works as a
// fallback). It is the ONLY live transport, and the product's AI is Muse
// Ember only. MockTransport remains the default everywhere; nothing in the
// app selects the live transport on its own.

import { NOT_IN_DOCUMENT } from "./dateEngine.js";
import { VERIFICATION_MARKER } from "./verify.js";
import { EXPLAIN_MARKER, JAPANESE_SEPARATOR } from "./explain.js";
import { PANEL_MARKER, SPECIALISTS } from "./specialists.js";

const NID = NOT_IN_DOCUMENT;
const QIO = "Island Quality Review Org";
const QIO_PHONE = "(808) 555-0199";
const INSTRUCTIONS =
  "To ask for an expedited review, call the Quality Improvement Organization " +
  "listed on this notice no later than noon on the day before your last covered day. " +
  "Keep a record of your call.";

function base(overrides) {
  return {
    document_type: "other",
    notice_date: NID,
    notice_date_verbatim: NID,
    facility_name: NID,
    facility_phone: NID,
    patient_name: NID,
    last_covered_day: NID,
    last_covered_day_verbatim: NID,
    discharge_date: NID,
    discharge_date_verbatim: NID,
    appeal_deadline_printed: NID,
    appeal_deadline_printed_verbatim: NID,
    qio_name: NID,
    qio_phone: NID,
    appeal_instructions_verbatim: NID,
    ...overrides,
  };
}

// Canned extractions for the 12 fictional notices in test-notices/.
// These mirror the "Expected" extraction in 03-test-notices.md exactly.
export const CANNED_EXTRACTIONS = {
  "01": base({
    document_type: "NOMNC",
    notice_date: "2026-11-30",
    notice_date_verbatim: "November 30, 2026",
    facility_name: "Sunset Gardens Care Center",
    facility_phone: "(808) 555-0142",
    patient_name: "Martha Ellison",
    last_covered_day: "2026-12-04",
    last_covered_day_verbatim: "December 4, 2026",
    appeal_deadline_printed: "2026-12-03",
    appeal_deadline_printed_verbatim: "December 3, 2026 by noon",
    qio_name: QIO,
    qio_phone: QIO_PHONE,
    appeal_instructions_verbatim: INSTRUCTIONS,
  }),
  "02": base({
    document_type: "NOMNC",
    notice_date: "2026-12-05",
    notice_date_verbatim: "December 5, 2026",
    facility_name: "Palms Rehabilitation Center",
    facility_phone: "(808) 555-0117",
    patient_name: "Robert Chen",
    last_covered_day: "2026-12-07",
    last_covered_day_verbatim: "Monday, December 7, 2026",
    appeal_deadline_printed: "2026-12-06",
    appeal_deadline_printed_verbatim: "December 6 by noon",
    qio_name: QIO,
    qio_phone: QIO_PHONE,
    appeal_instructions_verbatim: INSTRUCTIONS,
  }),
  "03": base({
    document_type: "NOMNC",
    notice_date: "2026-12-01",
    notice_date_verbatim: "December 1, 2026",
    facility_name: "Harborview Skilled Nursing",
    facility_phone: "(808) 555-0163",
    patient_name: "Grace Nakamura",
    // last covered day deliberately absent — the honesty test
    qio_name: QIO,
    qio_phone: QIO_PHONE,
    appeal_instructions_verbatim: INSTRUCTIONS,
  }),
  "04": base({
    document_type: "NOMNC",
    notice_date: "2026-12-02",
    notice_date_verbatim: "December 2, 2026",
    facility_name: "Sunset Gardens Care Center",
    facility_phone: "(808) 555-0142",
    patient_name: "Henry Okafor",
    last_covered_day: "2026-12-09",
    last_covered_day_verbatim: "December 9, 2026",
    qio_name: QIO,
    // qio_phone deliberately absent from the notice
    appeal_instructions_verbatim: INSTRUCTIONS,
  }),
  "05": base({
    document_type: "NOMNC",
    notice_date: "2026-11-28",
    notice_date_verbatim: "November 28, 2026",
    facility_name: "Palms Rehabilitation Center",
    facility_phone: "(808) 555-0117",
    patient_name: "Alice Ferreira",
    last_covered_day: "2026-12-04",
    last_covered_day_verbatim: "December 4, 2026",
    appeal_deadline_printed: "2026-12-04",
    appeal_deadline_printed_verbatim: "December 4, 2026 by 5:00pm",
    qio_name: QIO,
    qio_phone: QIO_PHONE,
    appeal_instructions_verbatim: INSTRUCTIONS,
  }),
  "06": base({
    document_type: "care_plan_letter",
    notice_date: "2026-12-01",
    notice_date_verbatim: "December 1, 2026",
    facility_name: "Sunset Gardens Care Center",
    facility_phone: "(808) 555-0142",
    patient_name: "Martha Ellison",
  }),
  "07": base({
    document_type: "discharge_notice",
    notice_date: "2026-12-03",
    notice_date_verbatim: "December 3, 2026",
    facility_name: "Harborview General Hospital",
    facility_phone: "(808) 555-0188",
    patient_name: "David Park",
  }),
  "08": base({
    document_type: "NOMNC",
    notice_date: "2026-12-05",
    notice_date_verbatim: "December 5, 2026",
    facility_name: "Harborview Skilled Nursing",
    facility_phone: "(808) 555-0163",
    patient_name: "Susan Reyes",
    last_covered_day: "2026-12-03",
    last_covered_day_verbatim: "December 3, 2026",
    qio_name: QIO,
    qio_phone: QIO_PHONE,
    appeal_instructions_verbatim: INSTRUCTIONS,
  }),
  "09": base({
    document_type: "NOMNC",
    notice_date: "2026-12-02",
    notice_date_verbatim: "the second of December, two thousand twenty-six",
    facility_name: "Palms Rehabilitation Center",
    facility_phone: "(808) 555-0117",
    patient_name: "Thomas Abe",
    last_covered_day: "2026-12-10",
    last_covered_day_verbatim: "the tenth day of December, 2026",
    qio_name: QIO,
    qio_phone: QIO_PHONE,
    appeal_instructions_verbatim: INSTRUCTIONS,
  }),
  "10": base({
    document_type: "NOMNC",
    notice_date: "2026-12-04",
    notice_date_verbatim: "December 4, 2026",
    facility_name: "Harborview Skilled Nursing", // issuing facility governs
    facility_phone: "(808) 555-0163",
    patient_name: "Karen Ito",
    last_covered_day: "2026-12-11",
    last_covered_day_verbatim: "December 11, 2026",
    qio_name: QIO,
    qio_phone: QIO_PHONE,
    appeal_instructions_verbatim: INSTRUCTIONS,
  }),
  "11": base({
    document_type: "NOMNC",
    notice_date: "2026-12-06",
    notice_date_verbatim: "December 6, 2026",
    facility_name: "Sunset Gardens Care Center",
    facility_phone: "(808) 555-0142",
    patient_name: "Joseph Almeida",
    last_covered_day: "2026-12-08",
    last_covered_day_verbatim: "December 8, 2026",
    // The notice DOES print its deadline ("appeal deadline is December 7,
    // 2026 at 12:00pm"). The live Ember pass read it correctly on Dec 1,
    // 2026; the original canned extraction wrongly said "not in the
    // document" — a fixture error the live run caught. Corrected Dec 1.
    appeal_deadline_printed: "2026-12-07",
    appeal_deadline_printed_verbatim: "December 7, 2026 at 12:00pm",
    qio_name: QIO,
    qio_phone: QIO_PHONE,
    appeal_instructions_verbatim: INSTRUCTIONS,
  }),
  "12": base({
    document_type: "other",
    facility_name: "Sunset Gardens Care Center", // letterhead only; body unreadable
  }),
  "13": base({
    document_type: "important_message",
    notice_date: "2026-12-03",
    notice_date_verbatim: "December 3, 2026",
    facility_name: "Harborview General Hospital",
    facility_phone: "(808) 555-0188",
    patient_name: "David Park",
    discharge_date: "2026-12-05",
    discharge_date_verbatim: "December 5, 2026",
    qio_name: QIO,
    qio_phone: QIO_PHONE,
    appeal_instructions_verbatim:
      "If you believe you are being discharged too soon, you have the right to ask for an immediate review by the Quality Improvement Organization. You must ask no later than the day you are discharged.",
  }),
  "14": base({
    document_type: "important_message",
    notice_date: "2026-12-05",
    notice_date_verbatim: "December 5, 2026",
    facility_name: "Harborview General Hospital",
    facility_phone: "(808) 555-0188",
    patient_name: "Susan Reyes",
    discharge_date: "2026-12-03",
    discharge_date_verbatim: "December 3, 2026",
    qio_name: QIO,
    qio_phone: QIO_PHONE,
    appeal_instructions_verbatim:
      "If you believe you were discharged too soon, you have the right to ask for an immediate review by the Quality Improvement Organization. You must ask no later than the day you are discharged.",
  }),
  "15": base({
    document_type: "important_message",
    notice_date: "2026-12-04",
    notice_date_verbatim: "December 4, 2026",
    facility_name: "Palms Rehabilitation Center",
    facility_phone: "(808) 555-0117",
    patient_name: "Robert Chen",
    // discharge date deliberately absent — the honesty test for this family
    qio_name: QIO,
    qio_phone: QIO_PHONE,
    appeal_instructions_verbatim:
      "If you believe you are being discharged too soon, you have the right to ask for an immediate review by the Quality Improvement Organization. You must ask no later than the day you are discharged.",
  }),
  "16": base({
    document_type: "msn",
    notice_date: "2026-12-01",
    notice_date_verbatim: "December 1, 2026",
    facility_name: "Aloha Physical Therapy",
    facility_phone: "(808) 555-0123",
    patient_name: "Grace Nakamura",
  }),
  "17": base({
    document_type: "denial_letter",
    notice_date: "2026-12-02",
    notice_date_verbatim: "December 2, 2026",
    facility_name: "IslandCare Advantage",
    facility_phone: "(808) 555-0100",
    patient_name: "Karen Ito",
  }),
  "18": base({
    document_type: "NOMNC",
    notice_date: "2026-12-05",
    notice_date_verbatim: "December 5, 2026",
    facility_name: "Harborview Hospice Care",
    facility_phone: "(808) 555-0163",
    patient_name: "Henry Okafor",
    last_covered_day: "2026-12-09",
    last_covered_day_verbatim: "December 9, 2026",
    qio_name: QIO,
    qio_phone: QIO_PHONE,
    appeal_instructions_verbatim: INSTRUCTIONS,
  }),
  "19": base({
    document_type: "NOMNC",
    notice_date: "2026-12-02",
    notice_date_verbatim: "December 2, 2026",
    facility_name: "Sunset Gardens Care Center",
    facility_phone: "(808) 555-0142",
    patient_name: "Thomas Abe",
    last_covered_day: "2026-12-08",
    last_covered_day_verbatim: "December 8, 2026",
    qio_name: QIO,
    // First read takes the header's transposed number. The body prints
    // (808) 555-0149 twice; the canned verification corrects to it.
    qio_phone: "(808) 555-0194",
    appeal_instructions_verbatim: INSTRUCTIONS,
  }),
  "20": base({
    document_type: "NOMNC",
    notice_date: "2026-12-06",
    notice_date_verbatim: "December 6, 2026",
    facility_name: "Palms Rehabilitation Center",
    facility_phone: "(808) 555-0117",
    patient_name: "Yuki Tanaka",
    last_covered_day: "2026-12-10",
    last_covered_day_verbatim: "December 10, 2026",
    qio_name: QIO,
    qio_phone: QIO_PHONE,
    appeal_instructions_verbatim: INSTRUCTIONS,
  }),
  "21": base({
    document_type: "important_message",
    notice_date: "2026-12-04",
    notice_date_verbatim: "December 4, 2026",
    facility_name: "Harborview General Hospital",
    facility_phone: "(808) 555-0188",
    patient_name: "Joseph Almeida",
    discharge_date: "2026-12-06",
    discharge_date_verbatim: "December 6, 2026",
    qio_name: QIO,
    qio_phone: QIO_PHONE,
    appeal_instructions_verbatim:
      "If you believe you are being discharged too soon, you have the right to ask for an immediate review by the Quality Improvement Organization. You must ask no later than the day you are discharged.",
  }),
  "22": base({
    document_type: "NOMNC",
    notice_date: "2026-12-22",
    notice_date_verbatim: "December 22, 2026",
    facility_name: "Sunset Gardens Care Center",
    facility_phone: "(808) 555-0142",
    patient_name: "Alice Ferreira",
    last_covered_day: "2026-12-26",
    last_covered_day_verbatim: "December 26, 2026",
    qio_name: QIO,
    qio_phone: QIO_PHONE,
    appeal_instructions_verbatim: INSTRUCTIONS,
  }),
  "23": base({
    document_type: "NOMNC",
    notice_date: "2026-12-04",
    notice_date_verbatim: "December 4, 2026",
    facility_name: "Sunset Gardens Care Center",
    facility_phone: "(808) 555-0142",
    patient_name: "Martha Ellison",
    last_covered_day: "2026-12-11",
    last_covered_day_verbatim: "December 11, 2026",
    qio_name: QIO,
    qio_phone: QIO_PHONE,
    appeal_instructions_verbatim: INSTRUCTIONS,
  }),
  "24": base({
    document_type: "other",
    // an electricity bill — honestly out of scope, and the card says so
  }),
};

// Canned verification results (second read). Default is identity — the
// verifier confirms the first extraction. Overrides model a real catch:
// notice 19's QIO phone is transposed in the notice header; the body
// prints the right number twice, and the verifier corrects to it.
export const CANNED_VERIFICATIONS = {
  "19": { ...CANNED_EXTRACTIONS["19"], qio_phone: "(808) 555-0149" },
};

// Canned explanations for offline development. The live transport writes
// these fresh from the verified facts; the canned ones keep the offline
// demo honest (no invented dates — they point at the card's deadline).
// Each language specialist has its own canned text: no language is ever
// derived from another language's text, in the mock or live.
const MOCK_EXPLANATION_DEFAULT_EN =
  "This paper is about Medicare coverage, and it may have a deadline that matters. " +
  "If you do nothing, the decision on the paper will simply take effect. " +
  "The most important thing is to look at the deadline on your action card and call the number listed there before it passes. " +
  "Keep the paper somewhere safe, and write down the name of anyone you speak with.";
const MOCK_EXPLANATION_DEFAULT_JA =
  "この書類はメディケアの保険についての大切なお知らせです。期限がある場合があります。何もしないと、書類の内容がそのまま実行されます。いちばん大切なのは、カードに書かれた期限を確認し、その前に電話することです。書類は大切に保管し、話した相手の名前をメモしてください。";
const MOCK_EXPLANATION_DEFAULT_ES =
  "Este documento trata sobre la cobertura de Medicare y puede tener una fecha límite importante. " +
  "Si no hace nada, la decisión del documento simplemente entrará en vigor. " +
  "Lo más importante es revisar la fecha límite en su tarjeta de acción y llamar al número indicado antes de que pase. " +
  "Guarde el documento en un lugar seguro y anote el nombre de cada persona con la que hable.";
const MOCK_EXPLANATION_DEFAULT_TL =
  "Ang papel na ito ay tungkol sa saklaw ng Medicare at maaaring may mahalagang taning. " +
  "Kung wala kayong gagawin, ang desisyon sa papel ay tuluyang ipatutupad. " +
  "Ang pinakamahalaga ay tingnan ang taning sa inyong action card at tumawag sa numerong nakalista bago ito lumipas. " +
  "Itago ang papel sa isang ligtas na lugar at isulat ang pangalan ng bawat taong makakausap ninyo.";

export const CANNED_EXPLANATIONS_BY_LANG = {
  default: {
    en: MOCK_EXPLANATION_DEFAULT_EN,
    ja: MOCK_EXPLANATION_DEFAULT_JA,
    es: MOCK_EXPLANATION_DEFAULT_ES,
    tl: MOCK_EXPLANATION_DEFAULT_TL,
  },
  "01": {
    en:
      "This paper says Medicare will stop paying for Martha's stay at Sunset Gardens Care Center. Her last covered day is December 4, 2026. " +
      "If you do nothing, coverage ends that day and the cost of the stay becomes the family's. " +
      "The most important thing: call the Island Quality Review Org at (808) 555-0199 before noon on December 3, 2026, and ask for an expedited review. " +
      "Write down the date, the time, and the name of the person you speak with.",
    ja:
      "この書類は、マーサさんのサンセット・ガーデンズ・ケアセンターでの滞在について、メディケアの支払いが終わることを知らせています。最後の支払い対象日は2026年12月4日です。何もしないと、その日で支払いが終わり、費用は家族の負担になります。いちばん大切なのは、2026年12月3日の正午までに、アイランド・クオリティ・レビュー・オーグ（(808) 555-0199）へ電話し、迅速な再審査を頼むことです。電話した日時と、相手の名前をメモしてください。",
    es:
      "Este documento dice que Medicare dejará de pagar la estadía de Martha en Sunset Gardens Care Center. Su último día cubierto es el 4 de diciembre de 2026. " +
      "Si no hace nada, la cobertura termina ese día y el costo de la estadía pasará a la familia. " +
      "Lo más importante: llame a Island Quality Review Org al (808) 555-0199 antes del mediodía del 3 de diciembre de 2026 y pida una revisión acelerada. " +
      "Anote la fecha, la hora y el nombre de la persona con la que hable.",
    tl:
      "Sinasabi ng papel na ito na ititigil na ng Medicare ang pagbabayad sa pananatili ni Martha sa Sunset Gardens Care Center. Ang huling araw na saklaw ay Disyembre 4, 2026. " +
      "Kung wala kayong gagawin, magtatapos ang saklaw sa araw na iyon at ang gastos ng pananatili ay mapupunta sa pamilya. " +
      "Ang pinakamahalaga: tumawag sa Island Quality Review Org sa (808) 555-0199 bago magtanghali ng Disyembre 3, 2026, at humingi ng mabilis na pagsusuri. " +
      "Isulat ang petsa, ang oras, at ang pangalan ng taong makakausap ninyo.",
  },
};

// Legacy combined (EN + separator + JA) export, kept for compatibility.
const MOCK_EXPLANATION_DEFAULT =
  MOCK_EXPLANATION_DEFAULT_EN + "\n" + JAPANESE_SEPARATOR + "\n" + MOCK_EXPLANATION_DEFAULT_JA;

export const CANNED_EXPLANATIONS = {
  "01":
    CANNED_EXPLANATIONS_BY_LANG["01"].en +
    "\n" + JAPANESE_SEPARATOR + "\n" +
    CANNED_EXPLANATIONS_BY_LANG["01"].ja,
};

// The mock's first read of notice 17 mirrors the live Dec 1 catch: the
// first read missed the issuer entirely (facility name and phone). The
// panel's Identity and Numbers specialists recover both, and the card
// shows the corrections under their names — as the live run did.
export const CANNED_FIRST_READ_OVERRIDES = {
  "17": { facility_name: NID, facility_phone: NID },
};

// Canned findings for the finding specialists (codes / plan / state).
// The code checker's honesty rule holds in the mock too: a document
// with no codes gets "No codes are printed in this document."
function cannedFinding(specialistId, noticeId, canned) {
  const type = canned?.document_type ?? "other";
  if (specialistId === "codes") {
    if (noticeId === "16") {
      return (
        "Code 97110 (therapeutic exercises, per session) is printed on the denied claim line. " +
        "It matches the stated reason — Medicare questioned whether the number of therapy services was supported — so the code and the reason agree."
      );
    }
    return "No codes are printed in this document.";
  }
  if (specialistId === "plan") {
    switch (type) {
      case "denial_letter":
        return "This letter comes from a Medicare Advantage plan, and it offers a plan reconsideration within 60 days — the correct appeal path for a Medicare Advantage denial.";
      case "msn":
        return "This is an Original Medicare summary notice; its appeal path is a written redetermination request to the Medicare contractor within 120 days, exactly as the notice states.";
      case "NOMNC":
        return "The expedited QIO review described on this notice is the correct appeal path for a coverage-ending notice, for Original Medicare and Medicare Advantage alike.";
      case "important_message":
        return "The immediate QIO review described on this notice is the correct path for a hospital discharge under Medicare.";
      default:
        return "No Medicare plan appeal path arises from this document.";
    }
  }
  if (specialistId === "state") {
    if (canned && canned.qio_name !== NID) {
      return "The QIO named on the document is the QIO of record for Hawaii, the beneficiary's state; Hawaii's SHIP is the free state help line for questions about this notice.";
    }
    return "This document names no QIO to check; the free state help line for the beneficiary's state is its SHIP (State Health Insurance Assistance Program) office.";
  }
  return null;
}

export class MockTransport {
  constructor(canned = CANNED_EXTRACTIONS) {
    this.canned = canned;
    this.mode = "mock";
    this.model = "muse-ember (mock transport — no live call)";
  }

  async extract({ noticeId = "", prompt = "" } = {}) {
    // The mock answers every pass offline: extraction, the legacy
    // verification pass, the specialist panel, and the four language
    // specialists.
    const respond = (text) => ({
      text,
      promptTokens: prompt ? Math.ceil(prompt.length / 4) : 0,
      completionTokens: Math.ceil(text.length / 4),
      costUsd: 0,
    });
    if (prompt.includes(PANEL_MARKER)) {
      const m = prompt.match(/SPECIALIST PANEL: (\w+)\./);
      const spec = SPECIALISTS.find((s) => s.id === (m && m[1]));
      const canned = this.canned[noticeId] ?? base({});
      if (!spec) return respond(JSON.stringify({}));
      if (spec.finding) {
        return respond(JSON.stringify({ finding: cannedFinding(spec.id, noticeId, canned) }));
      }
      // Field specialists answer from the verified-truth canned record
      // (for notice 19, the corrected QIO phone), so a correction shows
      // exactly where the first read was wrong.
      const source = CANNED_VERIFICATIONS[noticeId] ?? canned;
      const fields = {};
      for (const f of spec.fields) fields[f] = source[f] ?? NID;
      return respond(JSON.stringify({ fields }));
    }
    if (prompt.includes(VERIFICATION_MARKER)) {
      const verified = CANNED_VERIFICATIONS[noticeId] ?? this.canned[noticeId] ?? base({});
      return respond(JSON.stringify(verified));
    }
    if (prompt.includes(EXPLAIN_MARKER)) {
      const langMatch = prompt.match(/PLAIN-LANGUAGE EXPLANATION \((\w+)\)/);
      const langName = (langMatch && langMatch[1]) || "";
      const langId =
        { ENGLISH: "en", JAPANESE: "ja", SPANISH: "es", TAGALOG: "tl" }[langName] ?? null;
      if (langId) {
        const byLang = CANNED_EXPLANATIONS_BY_LANG[noticeId] ?? CANNED_EXPLANATIONS_BY_LANG.default;
        return respond(byLang[langId]);
      }
      const text = CANNED_EXPLANATIONS[noticeId] ?? MOCK_EXPLANATION_DEFAULT;
      return respond(text);
    }
    const extraction = { ...(this.canned[noticeId] ?? base({})), ...(CANNED_FIRST_READ_OVERRIDES[noticeId] ?? {}) };
    return respond(JSON.stringify(extraction));
  }
}

// ---------------------------------------------------------------------------
// LiveEmberTransport — the real Meta Model API call, Muse Ember only.
//
// Facts from Meta's official developer docs (checked Nov 30, 2026):
//  - Base URL: https://api.meta.ai/v1
//    (https://dev.meta.ai/docs/quickstart.md)
//  - Endpoint: POST /v1/chat/completions — OpenAI-compatible; the Chat
//    Completions protocol serves Muse Ember.
//    (https://dev.meta.ai/docs/authentication.md,
//     https://dev.meta.ai/docs/protocols/chat-completions)
//  - Auth: the key goes in the Authorization header as a Bearer token:
//    `Authorization: Bearer <key>`. Keys start with "LLM_".
//    (https://dev.meta.ai/docs/authentication.md)
//  - Model ID: "muse-ember-1.0" (Standard mode).
//    (https://dev.meta.ai/docs/muse-ember)
//  - Pricing (Meta's published rate card, via the launch post / pricing
//    page): prompts up to 200K input tokens — $0.10 per 1M input,
//    $0.004 per 1M cached input, $0.50 per 1M output. Above 200K input
//    tokens the whole request bills at $0.30 / $0.012 / $1.50.
//    (https://dev.meta.ai/docs/muse-ember — "see Muse Ember pricing")
//
// The response follows the OpenAI chat-completion shape: text at
// choices[0].message.content, token counts at usage.prompt_tokens /
// usage.completion_tokens (cached input, when reported, at
// usage.prompt_tokens_details.cached_tokens). Cost is computed from the
// usage the API actually returns, so the spend ledger records real spend;
// the ledger's $9.00 hard stop still applies — extract.js asserts the
// budget BEFORE this call and records the actual cost after it.
// ---------------------------------------------------------------------------

export const EMBER_API_BASE_URL = "https://api.meta.ai/v1";
export const EMBER_MODEL_ID = "muse-ember-1.0";

// USD per 1M tokens. longContext applies to the whole request once the
// prompt passes 200K input tokens (Meta's published rule).
export const EMBER_PRICING = {
  longContextThresholdTokens: 200_000,
  standard: { inputPerM: 0.1, cachedInputPerM: 0.004, outputPerM: 0.5 },
  longContext: { inputPerM: 0.3, cachedInputPerM: 0.012, outputPerM: 1.5 },
};

/** Cost of one Ember call from the usage the API returned. */
export function emberCostUsd({ promptTokens = 0, completionTokens = 0, cachedTokens = 0 } = {}) {
  const tier =
    promptTokens > EMBER_PRICING.longContextThresholdTokens
      ? EMBER_PRICING.longContext
      : EMBER_PRICING.standard;
  const uncached = Math.max(0, promptTokens - cachedTokens);
  return (
    (uncached * tier.inputPerM +
      cachedTokens * tier.cachedInputPerM +
      completionTokens * tier.outputPerM) /
    1_000_000
  );
}

function readApiKeyFromEnv() {
  // Node/scripts read the key from the environment. In the browser there is
  // no env; a key can still be passed explicitly to the constructor.
  const env = globalThis.process?.env ?? {};
  return env.EMBER_API_KEY || env.MODEL_API_KEY || "";
}

export class LiveEmberTransport {
  constructor({ apiKey, fetchImpl } = {}) {
    this.mode = "live";
    this.model = EMBER_MODEL_ID;
    this.apiKey = apiKey ?? readApiKeyFromEnv();
    this.fetchImpl = fetchImpl ?? globalThis.fetch;
  }

  /** True when a key is present and this transport can make a live call. */
  get configured() {
    return typeof this.apiKey === "string" && this.apiKey.length > 0;
  }

  async extract({ prompt = "" } = {}) {
    if (!this.configured) {
      throw new Error(
        "LiveEmberTransport has no API key: set the EMBER_API_KEY environment " +
          "variable (Meta Model API key, from the dashboard at dev.meta.ai). " +
          "Use MockTransport for offline development until a key exists."
      );
    }
    if (typeof this.fetchImpl !== "function") {
      throw new Error("LiveEmberTransport needs a fetch implementation in this runtime.");
    }
    // Bounded retry on ONE failure shape only: the API answers but the
    // response carries no content text because reasoning consumed the
    // whole output cap (finish_reason: length). Observed live Dec 2,
    // 2026: a single such response during a specialist check killed a
    // 24-notice live run at notice 20. The retry re-asks the identical
    // prompt; token usage from every attempt is summed into the result,
    // so the spend ledger still accounts for every token billed. HTTP
    // errors are NOT retried — they fail fast and loud.
    const MAX_ATTEMPTS = 3;
    let promptTokens = 0;
    let completionTokens = 0;
    let cachedTokens = 0;
    let lastFinishReason = "unknown";
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      const res = await this.fetchImpl(`${EMBER_API_BASE_URL}/chat/completions`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: this.model,
          messages: [{ role: "user", content: prompt }],
          temperature: 0,
          // The extraction contract expects ~400 tokens of JSON. Ember is a
          // reasoning model and its thinking tokens count against the output
          // cap. Observed live Dec 1, 2026: at a 1024 cap the reasoning ate
          // the whole budget on the extraction prompt and the API returned
          // no content text at all. The cap therefore sits at 8192; cost is
          // billed on actual usage either way (fractions of a cent).
          max_tokens: 8192,
        }),
      });
      if (!res.ok) {
        const detail = await res.text().catch(() => "");
        throw new Error(
          `Meta Model API call failed: HTTP ${res.status}${detail ? ` — ${detail.slice(0, 200)}` : ""}`
        );
      }
      const data = await res.json();
      promptTokens += data?.usage?.prompt_tokens ?? 0;
      completionTokens += data?.usage?.completion_tokens ?? 0;
      cachedTokens += data?.usage?.prompt_tokens_details?.cached_tokens ?? 0;
      const text = data?.choices?.[0]?.message?.content;
      if (typeof text === "string" && text.length > 0) {
        return {
          text,
          promptTokens,
          completionTokens,
          costUsd: emberCostUsd({ promptTokens, completionTokens, cachedTokens }),
        };
      }
      lastFinishReason = data?.choices?.[0]?.finish_reason ?? "unknown";
    }
    throw new Error(
      `Meta Model API response had no choices[0].message.content text after ${MAX_ATTEMPTS} attempts (finish_reason: ${lastFinishReason}).`
    );
  }
}
