// Runs on secure (https) pages. Does nothing until the page shows an empty code box.
// Then it asks for a code that has just arrived from the same domain, fills it, and
// says who sent it. It never presses a button or submits a form.
(() => {
  'use strict';

  const CHECK_EVERY = 2000;
  const GIVE_UP_AFTER = 10 * 60 * 1000;
  const LOOK_BACK = 2 * 60 * 1000;   // the email can arrive just before the box appears
  const SETTLE = 6000;               // a code already waiting may be from an earlier try
  const CERTAIN = 80;
  const SAY_WAITING_FOR = 60 * 1000;
  const refreshGap = (waited) => (waited < 60 * 1000 ? 5000 : 20000); // how often Gmail is asked to refresh

  globalThis.emailCodesAuto?.stop();

  let boxSince = null;
  let early;                         // the code already there at the first look
  let asking = false;
  let refreshedAt = 0;
  const tried = new Set();

  let note = null;
  let noteText = null;
  let noteTimer = null;
  function say(text, forMs) {
    clearTimeout(noteTimer);
    noteTimer = null;
    if (!note) {
      // The note sits in a closed shadow root, so the page cannot read what it says.
      note = document.createElement('div');
      noteText = document.createElement('div');
      noteText.setAttribute('role', 'status');
      note.attachShadow({ mode: 'closed' }).append(noteText);
      Object.assign(noteText.style, {
        all: 'initial', position: 'fixed', right: '20px', bottom: '20px', zIndex: '2147483647', maxWidth: '300px',
        padding: '10px 14px', borderRadius: '10px', background: '#1d1f24', color: '#eceef2', border: '1px solid #3b3f48',
        boxShadow: '0 6px 20px rgba(0,0,0,.35)', font: '13px/1.45 system-ui, sans-serif', overflowWrap: 'anywhere', pointerEvents: 'none',
      });
    }
    if (noteText.textContent !== text) noteText.textContent = text;
    if (!note.isConnected) document.documentElement.append(note);
    if (forMs) noteTimer = setTimeout(hush, forMs);
  }
  function hush() { clearTimeout(noteTimer); noteTimer = null; note?.remove(); }
  function reset() { if (boxSince !== null) { boxSince = null; early = undefined; } }

  const SAY = {
    waiting: 'Email Code Autofill: looking for your code in Gmail…',
    'no-gmail': 'Email Code Autofill: open Gmail in another tab and I’ll fill the code.',
    asleep: 'Email Code Autofill: your Gmail tab is asleep. Click it once, then come back here.',
    held: 'Email Code Autofill: a code arrived, but its sender doesn’t match this site, so I held it. Click the envelope icon to see it.',
    money: 'Email Code Autofill: this code looks like it approves a payment, so I held it. Click the envelope icon to fill it.',
    'cut-off': 'Email Code Autofill: Gmail’s preview cuts this code off. Open the email and I’ll fill it.',
  };

  async function tick() {
    if (!chrome.runtime?.id) { stop(); return; }              // the extension was reloaded or removed
    if (asking || document.visibilityState !== 'visible') return;
    if (EmailCodes.isMoneyPage(location.href)) { hush(); reset(); return; }
    const box = fillCode(null, null);
    if (box.score < CERTAIN) { if (boxSince !== null) hush(); reset(); return; }
    if (boxSince === null) boxSince = Date.now();
    if (!box.empty || Date.now() - boxSince > GIVE_UP_AFTER) { if (!noteTimer) hush(); return; }

    asking = true;
    try {
      const notBefore = Math.floor((boxSince - LOOK_BACK) / 60000) * 60000; // Gmail shows whole minutes
      const refresh = Date.now() - refreshedAt >= refreshGap(Date.now() - boxSince);
      if (refresh) refreshedAt = Date.now();
      const answer = await chrome.runtime.sendMessage({ want: 'code', notBefore, refresh });
      const code = answer?.status === 'found' && !tried.has(answer.code) ? answer.code : null;
      if (early === undefined) early = code;
      if (!code || (code === early && Date.now() - boxSince < SETTLE)) {
        const status = answer?.status === 'found' ? 'waiting' : answer?.status;
        const quiet = (status === 'waiting' || status === 'no-gmail') && Date.now() - boxSince > SAY_WAITING_FOR;
        if (SAY[status] && !quiet) say(SAY[status]); else hush();
        return;
      }
      // Things may have moved on while waiting for the answer.
      const now = fillCode(null, null);
      if (!now.empty || EmailCodes.isMoneyPage(location.href)) return;
      tried.add(code);
      const { filled } = fillCode({ length: code.replace(/-/g, '').length }, code);
      say(filled ? `Email Code Autofill: filled the code from ${answer.email}.`
        : 'Email Code Autofill: this page did not take the code. Click the envelope icon to copy it.', 7000);
    } catch {
      if (!chrome.runtime?.id) stop();
    } finally {
      asking = false;
    }
  }

  const timer = setInterval(tick, CHECK_EVERY);
  function stop() { clearInterval(timer); hush(); }
  globalThis.emailCodesAuto = { stop };
  tick();
})();
