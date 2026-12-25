// Decides whether an email's sender belongs to the site being signed in to,
// and which code to offer first. Pure logic: no page access, no network.
(() => {
  'use strict';

  // Country endings where the site name sits one level deeper (acme.co.uk).
  const SECOND_LEVEL = /^(?:com|co|net|org|gov|edu|ac|gob|nic|or|ne)$/;

  // Different domains run by the same company. Only add a pair you are certain of.
  const SAME_COMPANY = [
    ['microsoft.com', 'microsoftonline.com', 'live.com', 'office.com'],
    ['google.com', 'youtube.com'],
    ['atlassian.com', 'atlassian.net', 'bitbucket.org', 'trello.com'],
    ['x.com', 'twitter.com'],
    ['facebook.com', 'facebookmail.com', 'instagram.com', 'meta.com'],
    ['apple.com', 'icloud.com'],
    ['amazon.com', 'amazon.ae', 'amazon.sa', 'amazon.in', 'amazon.co.uk'],
    ['notion.so', 'notion.com'],
  ];

  // Anyone can send from these, so they never prove who the sender is.
  const PUBLIC_MAIL = new Set(['gmail.com', 'googlemail.com', 'outlook.com', 'hotmail.com', 'live.com', 'msn.com', 'yahoo.com', 'icloud.com', 'me.com', 'mac.com', 'aol.com', 'proton.me', 'protonmail.com', 'gmx.com', 'zoho.com', 'yandex.com']);

  // Pages here are written by users, so the site name proves nothing.
  const USER_PAGES = /^(?:sites|docs|script|drive)\.google\.com$|^forms\.office\.com$|^(?!www\.)[^.]+\.(?:wordpress|tumblr|substack|jotform|typeform|wixsite|weebly|zendesk|myshopify)\.com$/;

  function siteOf(host) {
    const parts = String(host || '').toLowerCase().replace(/\.$/, '').split('.').filter(Boolean);
    if (parts.length <= 2 || /^\d+$/.test(parts.at(-1))) return parts.join('.');
    const deep = parts.at(-1).length === 2 && SECOND_LEVEL.test(parts.at(-2));
    return parts.slice(deep ? -3 : -2).join('.');
  }

  function senderMatchesSite(email, pageUrl) {
    let url;
    try { url = new URL(pageUrl); } catch { return false; }
    if (url.protocol !== 'https:' || USER_PAGES.test(url.hostname)) return false;
    const sender = siteOf(String(email || '').split('@').pop());
    const site = siteOf(url.hostname);
    if (!sender.includes('.') || PUBLIC_MAIL.has(sender)) return false;
    return sender === site || SAME_COMPANY.some((group) => group.includes(sender) && group.includes(site));
  }

  // Codes that approve money are never filled automatically.
  const MONEY_PATH = /transact|payment|payout|withdraw|transfer|approv|wallet|trad(?:e|ing)|order|beneficiar|settle|checkout|remit/i;

  function isMoneyPage(pageUrl) {
    try {
      const url = new URL(pageUrl);
      return MONEY_PATH.test(url.pathname + url.hash); // not the query: it often names the page to return to
    } catch { return true; }
  }

  // Newest code per sender and mailbox, with codes for this site first.
  function rank(items, pageUrl) {
    const age = (item) => (item.when === null ? Infinity : -item.when);
    const newest = new Map();
    for (const item of [...items].sort((a, b) => age(a) - age(b) || 0)) {
      const key = `${item.account}|${item.email}`;
      const seen = newest.get(key);
      if (!seen || (!seen.code && item.code && seen.when === item.when)) newest.set(key, item);
    }
    return [...newest.values()]
      .map((item) => ({ ...item, matches: senderMatchesSite(item.email, pageUrl) }))
      .sort((a, b) => (b.matches - a.matches) || (!!b.code - !!a.code) || (age(a) - age(b)) || 0);
  }

  globalThis.EmailCodes = Object.assign(globalThis.EmailCodes || {}, { siteOf, senderMatchesSite, isMoneyPage, rank });
})();
