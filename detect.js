// Finds a one-time code in the text of one email.
// Pure text logic: no page access, no network, nothing stored.
// Loaded in the Gmail tab, and directly by the tests.
(() => {
  'use strict';

  const MAX_TEXT = 4000;
  const HIDDEN = '\u00A4'; // stands in for text that can never be a code
  const THRESHOLD = 45;

  const CODE = '(?<!\\w)(?:codes?|otp|o\\.t\\.p\\.?|passcode|pin|password|token|الرمز|رمز|كود)(?!\\w)';

  // Wording that only sign-in or verification emails use.
  const STRONG = new RegExp([
    '(?:verification|security|authentication|authori[sz]ation|log[- ]?in|sign[- ]?in|sign[- ]?up|access|confirmation|one[- ]?time|single[- ]use|temporary|2fa|mfa|two[- ](?:factor|step)|2[- ]step)\\s+(?:code|pass\\s?code|password|pin)',
    '\\botp\\b', '\\bpasscode\\b',
    "\\bverify (?:your|it'?s|this|that)\\b",
    '\\bcode to (?:sign|log|verify|confirm|continue|complete|finish)',
    'رمز (?:التحقق|الأمان|الدخول|التأكيد)',
  ].join('|'), 'i');
  const STRONG_NOT_CONFIRMATION = /(?:verification|security|authentication|log[- ]?in|sign[- ]?in|one[- ]?time)\s+(?:code|pass\s?code|password|pin)|\botp\b|\bpasscode\b/i;
  const WEAK = new RegExp(`\\byour\\s+[^.\\n]{0,40}${CODE}|\\b(?:sign|log)(?:ging)?[- ]?in\\b|\\bverif|\\bdo not share|\\bnever share|رمز|كود`, 'i');

  const MARKETING = /% off|\bcheckout\b|\bdiscount|\bcoupon|\bpromo|\bshop now|\bfree shipping|\bsale\b|\bvoucher/i;
  const MEETING = /\b(?:meeting|webinar) id\b|\bjoin (?:the |a )?(?:zoom |teams )?meeting/i;
  const TRAVEL = /\bflight|\bitinerary|\bboarding|\bhotel|\bcheck-?in\b|\breservation|\bbooking\b/i;

  const MONEY_ACTION = /\bwithdraw|\btransfer|\bpayment|\bpayout|\bpurchase|\btransaction|\bbeneficiar|\bremit|\bapprov/i;

  const MONTH = '(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?';
  const MONEY = '(?:USD[TC]?|BHD|BD|AED|SAR|KWD|QAR|OMR|INR|EUR|GBP|Rs\\.?|Dhs?\\.?)';

  // Text that is blanked out before looking for codes.
  const MASKS = [
    /\bhttps?:\/\/\S+|\bwww\.\S+/gi,
    /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g,
    /\b\d{4}(?:[ -]\d{4}){2,}\b/g,                                     // card numbers
    /\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){2,}(?: ?[A-Z0-9]{1,4})?\b/g,     // IBANs
    /(?:\+|\b00)\d{1,3}[ ().-]*\d[\d ().-]{5,14}\d/g,                  // +973 0012 3456
    /\(?\b\d{3}\)?[ .-]\d{3}[ .-]\d{4}\b/g,                            // 415-555-0132
    /\b\d{1,4}[\/.-]\d{1,2}[\/.-]\d{1,4}\b/g,                          // 24/12/2026
    new RegExp(`\\b\\d{1,2}(?:st|nd|rd|th)?[ -]+${MONTH},?[ -]+\\d{2,4}\\b`, 'gi'),
    new RegExp(`\\b${MONTH}\\s+\\d{1,2}(?:st|nd|rd|th)?,?\\s+\\d{4}\\b`, 'gi'),
    /\b\d{1,2}:\d{2}(?::\d{2})?\b/g,
    new RegExp(`(?:[$€£₹¥]|\\b${MONEY})\\s?\\d[\\d,]*(?:\\.\\d+)?`, 'gi'),
    new RegExp(`\\b\\d[\\d,]*(?:\\.\\d+)?\\s?(?:${MONEY}\\b|[%€])(?!\\s?\\d)`, 'gi'),
    /\b\d{1,3}(?:,\d{3})+(?:\.\d+)?\b/g,
    /\b\d+\.\d+\b/g,
    /#\s?\w*\d\w*/g,
    // "promo code", "order code" and similar are not sign-in codes
    /\b(?:promo(?:tional)?|discount|coupon|voucher|gift|referral|invite|invitation|offer|error|post(?:al)?|zip|country|area|dial(?:l?ing)?|product|item|swift|sort|branch|bank|source|qr|bar|status|currency|tax|booking|reservation|reference|order|tracking|pick-?up|collection|delivery|event|customer|client|member|employee)\s+codes?\b/gi,
  ];

  const TOKEN = /(?<![\w¤@#\/\\+=&$-])(?:[A-Z]{1,2}-(?=\d{4,8}(?!\d)))?(\d{3}[ -]\d{3}(?![ -]?\d)|\d{4}[ -]\d{4}(?![ -]?\d)|\d(?:[ \n]\d){5,7}(?![ \n]?\d)|\d{2} \d{2} \d{2}(?! ?\d)|\d{4,8}|[A-Z0-9]{3,5}-[A-Z0-9]{3,5}|[A-Z0-9]{5,8}|[a-z0-9]{6,8})(?![\w¤@\/\\=&-]|[.,:]\d)/g;

  const UNIT_AFTER = /^\s*-?\s*(?:minutes?|mins?|hours?|hrs?|seconds?|secs?|days?|weeks?|months?|years?|users?|people|customers?|items?|points?|miles|km|kg|gb|mb)\b/i;
  const STREET_AFTER = /^\s+(?:[A-Z][a-z]+\s+){1,2}(?:street|st|avenue|ave|road|rd|boulevard|blvd|drive|lane|way)\b/i;
  const FILLER = '(?:(?:id|no|number|num|ref|reference|in|with|at|on|us|is|was|digits?)\\b[\\s.]*){0,3}';
  const NOT_CODE_WORDS = 'order|invoice|receipt|reference|ref|booking|reservation|tracking|ticket|case|phone|tel|telephone|mobile|call|whatsapp|fax|text|po|box|building|bldg|road|block|suite|flat|floor|villa|account|acct|a\\/c|card|transaction|txn|payment|customer|client|member|employee|policy|licen[cs]e|registration|reg|cr|vat|trn|id|ending|ends|extension|ext|version|build|error|flight|pnr|room|since|year|copyright';
  const LABELLED_OTHER = new RegExp(`(?:\\b(?:${NOT_CODE_WORDS})\\b[\\s.]*${FILLER}|©\\s*)[:–-]?\\s*$`, 'i');
  // "Enter this code to verify your account 482913" is still a code
  const YOUR_THING = /\byour\s+(?:account|phone|mobile|device|identity|card|payment|transaction)\s*[:–-]?\s*$/i;

  const QUOTE = '["\'“”*]*';
  const BEFORE_DIRECT = new RegExp(`${CODE}\\s*(?:(?:is|are)\\b\\s*:?|[:=–—-])?\\s*${QUOTE}$`, 'i');
  const BEFORE_IS = new RegExp(`${CODE}[^.!?\\n]{0,60}(?:\\b(?:is|هو)|:)\\s*${QUOTE}$`, 'i');
  const BEFORE_LOOSE = new RegExp(`${CODE}[^.!?\\d]{0,60}$`, 'i');
  const AFTER_DIRECT = new RegExp(`^${QUOTE}\\s*(?:is|as|[–—:-])\\s+(?:your\\s|the\\s)?[^.\\n]{0,50}${CODE}`, 'i');
  const AFTER_TO = /^\s+to\s+(?:sign|log|verify|confirm|complete|reset|authenticate|continue|finish|access|activate)/i;
  const USE = /\b(?:use|enter|type|input|insert)\s+$/i;
  const CODE_WORD = new RegExp(CODE, 'i');

  function normalise(value) {
    return String(value || '')
      .slice(0, MAX_TEXT)
      .normalize('NFKC')
      .replace(/[\u200B-\u200F\u202A-\u202E\u2060\uFEFF\u00AD\u034F]/g, '')
      .replace(/[\u0660-\u0669]/g, (d) => d.charCodeAt(0) - 0x660)
      .replace(/[\u06F0-\u06F9]/g, (d) => d.charCodeAt(0) - 0x6F0)
      .replace(/[^\S\n]+/g, ' ')
      .replace(/ ?\n ?/g, '\n')
      .trim();
  }

  function looksLikeDate(digits) {
    if (/^(?:19|20)\d\d$/.test(digits)) return true;
    const m = /^(?:19|20)\d\d(\d\d)(\d\d)$/.exec(digits);
    return !!m && +m[1] >= 1 && +m[1] <= 12 && +m[2] >= 1 && +m[2] <= 31;
  }

  const compactOf = (token) => token.replace(/[ \n-]/g, '');

  function scoreToken(text, match, subjectEnd, strong) {
    const token = match[1];
    const start = match.index;
    const end = start + match[0].length;
    const before = text.slice(Math.max(0, start - 90), start);
    const after = text.slice(end, end + 90);

    const compact = compactOf(token);
    const digitsOnly = /^\d+$/.test(compact);
    if (!/\d/.test(token) && !token.includes('-')) return 0; // an ordinary word
    const unusual = /[a-z]/.test(token) || /^\d{1,2}[ \n]/.test(token);
    const lettersOnly = /^[A-Z]+$/.test(compact);

    if (UNIT_AFTER.test(after) || STREET_AFTER.test(after)) return 0;
    if (compact.length === 4 && /[*•xX.]{2,}\s?$/.test(before)) return 0; // card ending
    const soft = YOUR_THING.test(before);
    if (!soft && LABELLED_OTHER.test(before)) return 0;

    const direct = BEFORE_DIRECT.test(before) || AFTER_DIRECT.test(after);
    let score = 0;
    if (direct) score = 70;
    else if (BEFORE_IS.test(before) || (USE.test(before) && AFTER_TO.test(after))) score = 60;
    else if (BEFORE_LOOSE.test(before)) score = 45;

    if ((lettersOnly || unusual) && !direct && !(digitsOnly && score >= 60)) return 0;
    if (!digitsOnly && !score) return 0;
    if (digitsOnly && !direct && looksLikeDate(compact)) return 0;
    if (!direct && compact.length === 5 && /\b[A-Z]{2}\s*$/.test(before)) return 0; // US zip

    if (strong) score += 20;
    if (compact.length === 6) score += 10;
    if (CODE_WORD.test(text.slice(Math.max(0, start - 200), start))) score += 15;
    if (/(?:^|\n)$/.test(before) && /^(?:\n|$)/.test(after)) score += 20;
    if (start < subjectEnd) score += 10;
    if (soft) score -= 25;
    return score;
  }

  // Returns { code, likely, money }.
  // code: the code as text, or null. likely: the email reads like a code email.
  // money: the code approves a payment or transfer, going by the subject and the words around it.
  function findCode({ subject = '', body = '' } = {}) {
    const subjectText = normalise(subject);
    const original = `${subjectText}\n${normalise(body)}`;
    const strong = STRONG.test(original);

    if (!strong && (MARKETING.test(original) || !WEAK.test(original))) return { code: null, likely: false };
    if (MEETING.test(original)) return { code: null, likely: false };
    if (TRAVEL.test(original) && !STRONG_NOT_CONFIRMATION.test(original)) return { code: null, likely: false };

    const text = MASKS.reduce((t, re) => t.replace(re, (m) => HIDDEN.repeat(m.length)), original);
    let best = null;
    for (const match of text.matchAll(TOKEN)) {
      const score = scoreToken(text, match, subjectText.length, strong);
      if (score >= THRESHOLD && (!best || score > best.score)) best = { token: match[1], score, start: match.index, end: match.index + match[0].length };
    }
    if (!best) return { code: null, likely: strong };

    const compact = compactOf(best.token);
    const around = `${subjectText} ${original.slice(Math.max(0, best.start - 160), best.end + 60)}`;
    return { code: /^\d+$/.test(compact) ? compact : best.token, likely: true, money: MONEY_ACTION.test(around) };
  }

  globalThis.EmailCodes = Object.assign(globalThis.EmailCodes || {}, { findCode, normalise });
})();
