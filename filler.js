// Runs inside the sign-in page: after a click, or when a matching code arrives.
// Without a code it only reports how sure it is about the code box, and if it is empty.
// With a code it fills that box. It never presses a button or submits a form.
// Must stay self-contained: the browser copies this one function into the page.
function fillCode(shape, code) {
  'use strict';
  const length = shape ? shape.length : 0; // 0: not known yet
  const OTP = /one[-_ ]?time|\botp|otp\b|passcode|verif\w*[-_ ]*(?:code|pin|token)|(?:security|auth\w*|log[-_ ]?in|sign[-_ ]?in|access|confirm\w*|sms|e?mail)[-_ ]*(?:code|pin)|\b(?:2fa|mfa|totp)\b|two[-_ ]?(?:factor|step)|رمز/i;
  const CODE_WORD = /\b(?:code|pin|digits?)\b/i;
  const NEVER = /\bcv[vc]\b|\bcsc\b|captcha|promo|coupon|voucher|discount|gift|referr|invit|\bzip|postal|post[-_ ]?code|countr|dial|area[-_ ]?code|iban|swift|sort[-_ ]?code|search|card[-_ ]?(?:number|no\b)/i;
  const OTHER_FIELD = /e-?mail|phone|mobile|user|name\b|address|company/i;

  const inputs = shape ? [] : [...document.querySelectorAll('input')]; // a quick look: runs often
  if (shape) (function walk(root) {
    for (const el of root.querySelectorAll('*')) {
      if (el instanceof HTMLInputElement) inputs.push(el);
      if (el.shadowRoot) walk(el.shadowRoot);
    }
  })(document);

  const words = (...parts) => parts.filter(Boolean).join(' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ');
  const usable = (el) => !el.disabled && !el.readOnly && el.getClientRects().length > 0
    && getComputedStyle(el).visibility !== 'hidden' && ['text', 'tel', 'number', 'password'].includes(el.type);
  const describe = (el) => {
    const labelledBy = (el.getAttribute('aria-labelledby') || '').split(/\s+/).filter(Boolean)
      .map((id) => el.getRootNode().getElementById(id)?.textContent);
    return {
      own: words(el.name, el.id, el.getAttribute('data-testid')),
      label: words(el.placeholder, el.getAttribute('aria-label'), ...labelledBy, ...[...(el.labels || [])].map((l) => l.textContent)),
    };
  };

  function score(el) {
    const auto = (el.getAttribute('autocomplete') || '').toLowerCase();
    if (el.maxLength > 0 && el.maxLength < (length || 4)) return 0;
    if (/\bone-time-code\b/.test(auto)) return 100;
    if (/\bcc-|\b(?:email|username|postal-code|(?:new|current)-password)\b/.test(auto)) return 0;
    const { own, label } = describe(el);
    const all = `${own} ${label}`;
    if (NEVER.test(all)) return 0;
    const otp = OTP.test(all);
    if (el.type === 'password' && !otp) return 0;
    let points = otp ? 80 : 0;
    if (!points && OTHER_FIELD.test(own) && !CODE_WORD.test(own)) return 0;
    if (!points && CODE_WORD.test(all)) points = 55;
    if (!points && el.inputMode === 'numeric' && el.maxLength === length) points = 50;
    if (points && el.getRootNode().activeElement === el) points += 10;
    if (points && el.value) points -= 15;
    return points;
  }

  // Codes split across several one-character boxes
  function boxes() {
    const single = inputs.filter((el) => usable(el) && el.maxLength === 1);
    if (length ? single.length !== length : single.length < 4 || single.length > 8) return null;
    return single.some((el) => NEVER.test(words(el.name, el.id, el.getAttribute('aria-label')))) ? null : single;
  }

  const split = boxes();
  let target = null;
  let best = split ? 90 : 0;
  for (const el of inputs) {
    if (!usable(el) || (split && split.includes(el))) continue;
    const points = score(el);
    if (points > best) { best = points; target = el; }
  }
  if (!code) return { score: best, empty: target ? !target.value : !split || split.every((el) => !el.value) };
  if (best < 45) return { score: best, filled: false };

  const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
  const put = (el, value) => {
    el.focus();
    setValue.call(el, value);
    el.dispatchEvent(new InputEvent('input', { bubbles: true, composed: true, data: value, inputType: 'insertText' }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  };
  const compact = code.replace(/-/g, '');
  if (!target) {
    split.forEach((el, i) => put(el, compact[i]));
    return { score: best, filled: split.every((el, i) => el.value === compact[i]) };
  }
  put(target, target.maxLength > 0 && target.maxLength < code.length ? compact : code);
  return { score: best, filled: target.value.replace(/[^a-z0-9]/gi, '') === compact };
}
globalThis.fillCode = fillCode;
