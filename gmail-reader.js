// Runs inside an open Gmail tab, only while the popup is open or a page is waiting for a code.
// Reads what Gmail already shows, and hands back codes from the last 15 minutes.
// Email text never leaves the tab. The only button it ever presses is Gmail's own Refresh.
(() => {
  'use strict';

  const MAX_AGE = 15 * 60 * 1000;
  const MAX_ROWS = 50;
  const ROWS_WITHOUT_TIME = 5;

  const textOf = (el) => (el ? el.innerText || el.textContent || '' : '');

  // Gmail shows a clock time for today's emails and keeps the full date in the tooltip.
  function parseWhen(shown, tooltip, now) {
    const clean = (s) => EmailCodes.normalise(s).replace(/\s+at\s+/i, ' ');
    const clock = /^(\d{1,2})[:.](\d{2})\s*(am|pm|a\.m\.|p\.m\.|ص|م)?(?:\s*\(.*\))?$/i.exec(clean(shown));
    if (clock) {
      let hour = +clock[1];
      if (clock[3]) hour = (hour % 12) + (/^(?:p|م)/i.test(clock[3]) ? 12 : 0);
      const at = new Date(now);
      at.setHours(hour, +clock[2], 0, 0);
      if (at.getTime() > now + 2 * 60 * 1000) at.setDate(at.getDate() - 1);
      return at.getTime();
    }
    const full = clean(tooltip);
    const parsed = /[a-z]{3}/i.test(full) ? Date.parse(full) : NaN;
    return Number.isNaN(parsed) ? null : parsed;
  }

  function accountName(doc) {
    const inTitle = doc.title.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g);
    if (inTitle) return inTitle.at(-1).toLowerCase();
    const button = doc.querySelector('a[aria-label*="@"]');
    const inLabel = button && /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/.exec(button.getAttribute('aria-label'));
    return inLabel ? inLabel[0].toLowerCase() : 'Gmail';
  }

  function listedEmails(doc) {
    return [...doc.querySelectorAll('tr.zA, tr[role="row"]')].slice(0, MAX_ROWS).map((row) => {
      const time = row.querySelector('.xW span[title]') || row.querySelector('td:last-of-type span[title]');
      return {
        sender: [...row.querySelectorAll('[email]')].at(-1),
        subject: textOf(row.querySelector('.bog')),
        body: textOf(row.querySelector('.y2')) || textOf(row),
        shown: textOf(time),
        tooltip: time ? time.getAttribute('title') : '',
      };
    });
  }

  function openedEmails(doc) {
    const subject = textOf(doc.querySelector('h2.hP'));
    return [...doc.querySelectorAll('div.adn')].map((message) => {
      const time = message.querySelector('.g3');
      return {
        sender: message.querySelector('.gD[email]') || message.querySelector('[email]'),
        subject,
        body: textOf(message.querySelector('.a3s')),
        shown: textOf(time),
        tooltip: time ? time.getAttribute('title') : '',
      };
    });
  }

  function read(now, doc = document) {
    const account = accountName(doc);
    if (/^#(?:spam|trash)/.test(doc.location.hash)) return { account, sees: 'spam', items: [] };

    const opened = openedEmails(doc);
    const listed = listedEmails(doc);
    const items = [];
    const consider = (email, position) => {
      if (!email.sender) return;
      const when = parseWhen(email.shown, email.tooltip, now);
      if (when === null ? position >= ROWS_WITHOUT_TIME : now - when > MAX_AGE) return;
      const { code, likely, money } = EmailCodes.findCode(email);
      if (!code && !likely) return;
      items.push({
        code,
        money: !!money,
        when,
        account,
        email: (email.sender.getAttribute('email') || '').toLowerCase(),
        name: email.sender.getAttribute('name') || textOf(email.sender),
      });
    };
    opened.reverse().forEach(consider); // newest message in a conversation is last
    listed.forEach(consider);
    return { account, sees: opened.length + listed.length ? 'emails' : 'nothing', items };
  }

  // Browsers slow down hidden tabs, so Gmail can show new mail late. Pressing Refresh fixes that.
  // The button must say "Refresh", or carry both of Gmail's own markers for it in other languages.
  function refresh(doc = document) {
    if (doc.hasFocus()) return false; // someone is using this tab
    const button = [...doc.querySelectorAll('[role="button"]')].find((el) => {
      const label = el.getAttribute('aria-label') || el.getAttribute('data-tooltip') || '';
      return /^refresh$/i.test(label.trim()) || (el.getAttribute('act') === '20' && !!el.querySelector('.asf'));
    });
    if (!button) return false;
    for (const type of ['mouseover', 'mousedown', 'mouseup', 'click']) {
      button.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, view: doc.defaultView, button: 0 }));
    }
    return true;
  }

  globalThis.EmailCodes = Object.assign(globalThis.EmailCodes || {}, { read, parseWhen, refresh });
})();
