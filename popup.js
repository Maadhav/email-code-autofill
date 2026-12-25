// The popup. Codes live only in this window's memory and vanish when it closes.
(() => {
  'use strict';

  const CHECK_EVERY = 2000;
  const REFRESH_EVERY = 5000;
  const CLOSE_AFTER = 5 * 60 * 1000;
  const SURE_ENOUGH = 45;

  const $ = (id) => document.getElementById(id);
  let page = null;      // the tab being signed in to
  let lastView = '';
  let busy = false;
  let timer = null;
  let refreshedAt = 0;

  // Email text is untrusted, so it only ever goes in as plain text.
  function el(tag, className, ...children) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    node.append(...children.filter((c) => c !== null && c !== undefined));
    return node;
  }
  function button(label, onClick, primary) {
    const node = el('button', primary ? 'primary' : '', label);
    node.type = 'button';
    node.addEventListener('click', onClick);
    return node;
  }
  const show = (...nodes) => $('main').replaceChildren(...nodes);

  const hostOf = (url) => { try { return new URL(url).hostname; } catch { return ''; } };
  const canFill = (url) => /^https?:/.test(url || '') && hostOf(url) !== 'mail.google.com';

  function ago(when) {
    if (when === null) return 'time unknown';
    const minutes = Math.max(0, Math.round((Date.now() - when) / 60000));
    return minutes < 1 ? 'just now' : `${minutes} min ago`;
  }

  async function check() {
    if (busy) return;
    busy = true;
    try {
      const mailboxes = await EmailCodes.readMailboxes();
      const items = EmailCodes.rank(mailboxes.flatMap((m) => m.items), page.url);
      if (!items.some((i) => i.matches && i.code) && Date.now() - refreshedAt >= REFRESH_EVERY) {
        refreshedAt = Date.now();
        EmailCodes.refreshMailboxes(mailboxes);
      }
      const view = JSON.stringify([
        items.map((i) => [i.code, i.email, i.account, ago(i.when)]),
        mailboxes.map((m) => [m.tab.id, m.sees, m.account]),
      ]);
      if (view !== lastView) { lastView = view; render(items, mailboxes); }
    } finally {
      busy = false;
    }
  }

  function card(item, first) {
    const node = el('section', first ? 'item' : 'item small');
    const from = el('div', 'from', item.name && item.name !== item.email ? `${item.name} ` : '', el('span', 'muted', item.email));
    const details = el('div', 'muted', `${ago(item.when)} · ${item.account}`);

    if (!item.code) {
      node.append(from, details, el('p', '', 'This looks like a code email, but the preview cuts the code off. Open it in Gmail, then come back.'));
      node.append(el('div', 'actions', button('Show in Gmail', () => chrome.tabs.update(item.tabId, { active: true }))));
      return node;
    }

    node.append(el('div', 'code', item.code), from, details);
    if (!canFill(page.url)) {
      node.append(el('div', 'actions', button('Copy', () => copy(item))));
      return node;
    }
    if (!item.matches) {
      const sender = EmailCodes.siteOf(item.email.split('@').pop()) || 'an unknown sender';
      node.append(el('div', 'warn', `This code came from ${sender}, but you are on ${hostOf(page.url)}. Stop if you are not sure they belong together.`));
    }
    const fillButton = button(item.matches ? 'Fill code' : 'Fill anyway', () => fill(item), item.matches);
    node.append(el('div', 'actions', fillButton, button('Copy', () => copy(item))));
    if (first && item.matches) queueMicrotask(() => fillButton.focus());
    return node;
  }

  function render(items, mailboxes) {
    const seen = mailboxes.filter((m) => m.sees !== 'asleep').map((m) => m.account);
    $('footer').textContent = seen.length ? `Checking ${[...new Set(seen)].join(', ')}` : '';

    const notes = [];
    for (const m of mailboxes.filter((x) => x.sees === 'asleep')) {
      notes.push(el('section', 'item', el('p', '', 'A Gmail tab is asleep, so I can’t check it.'),
        button('Wake it up', () => chrome.tabs.reload(m.tab.id))));
    }
    for (const m of mailboxes.filter((x) => x.sees === 'nothing' || x.sees === 'spam')) {
      notes.push(el('section', 'item', el('p', '', `I can’t see your inbox in ${m.account}. Open the Inbox in that tab.`)));
    }

    if (!mailboxes.length) {
      show(el('p', '', 'No Gmail tab is open. Open one for each account you want checked.'),
        button('Open Gmail', () => chrome.tabs.create({ url: 'https://mail.google.com/mail/', active: false }), true));
      return;
    }
    if (!items.length) {
      show(el('p', '', 'No code yet.'), el('p', 'muted', 'I look every couple of seconds while this is open.'), ...notes);
      return;
    }
    show(...items.slice(0, 4).map((item, i) => card(item, i === 0)), ...notes);
  }

  function finish(...nodes) {
    clearInterval(timer);
    timer = null;
    show(...nodes);
  }

  async function copy(item) {
    await navigator.clipboard.writeText(item.code);
    finish(el('p', 'ok', 'Copied'), el('p', 'muted', 'It stays on your clipboard until you copy something else.'));
  }

  async function fill(item) {
    clearInterval(timer);
    const shape = { length: item.code.replace(/-/g, '').length };
    const failed = (text) => finish(el('p', '', text), el('div', 'code', item.code), el('div', 'actions', button('Copy', () => copy(item))));
    try {
      const now = await chrome.tabs.get(page.id);
      if (!now.url || new URL(now.url).origin !== new URL(page.url).origin) {
        finish(el('p', '', 'The page changed, so I did not fill anything. Close this and click the icon again.'));
        return;
      }
      const looks = await chrome.scripting.executeScript({ target: { tabId: page.id, allFrames: true }, func: fillCode, args: [shape, null] });
      const best = looks.filter((l) => l.result).sort((a, b) => b.result.score - a.result.score)[0];
      if (!best || best.result.score < SURE_ENOUGH) {
        failed('I couldn’t find the code box on this page. Copy the code and paste it in.');
        return;
      }
      // documentIds pins this to the exact page just checked, even if the tab moves on.
      const [done] = await chrome.scripting.executeScript({
        target: { tabId: page.id, documentIds: [best.documentId] }, func: fillCode, args: [shape, item.code],
      });
      if (!done?.result?.filled) { failed('The page did not accept the code. Copy it and paste it in.'); return; }
      finish(el('p', 'ok', 'Filled'), el('p', 'muted', 'Check the page, then press its own button to continue.'));
      setTimeout(() => window.close(), 1200);
    } catch {
      failed('Brave would not let me fill this page. Copy the code and paste it in.');
    }
  }

  async function start() {
    [page] = await chrome.tabs.query({ active: true, currentWindow: true });
    page = page || {};
    $('site').textContent = canFill(page.url) ? hostOf(page.url) : '';
    show(el('p', 'muted', 'Checking your Gmail tabs…'));
    timer = setInterval(check, CHECK_EVERY);
    setTimeout(() => window.close(), CLOSE_AFTER);
    await check();
  }
  start();
})();
