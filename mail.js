// Asks each open Gmail tab for recent codes. Shared by the popup and the background worker.
(() => {
  'use strict';

  const TAB_TIMEOUT = 3000;
  const withTimeout = (promise) => Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), TAB_TIMEOUT)),
  ]);

  async function readTab(tab) {
    if (tab.discarded || tab.frozen) return { tab, sees: 'asleep', items: [] };
    try {
      const target = { tabId: tab.id };
      await withTimeout(chrome.scripting.executeScript({ target, files: ['detect.js', 'gmail-reader.js'] }));
      const [{ result }] = await withTimeout(chrome.scripting.executeScript({
        target, func: (now) => globalThis.EmailCodes.read(now), args: [Date.now()],
      }));
      return { ...result, tab, items: result.items.map((item) => ({ ...item, tabId: tab.id })) };
    } catch {
      return { tab, sees: 'asleep', items: [] };
    }
  }

  async function readMailboxes() {
    const tabs = await chrome.tabs.query({ url: 'https://mail.google.com/mail/*' });
    return Promise.all(tabs.map(readTab));
  }

  // Asks Gmail to look for new mail now. The next read picks up whatever arrives.
  function refreshMailboxes(mailboxes) {
    for (const { tab, sees } of mailboxes) {
      if (sees === 'asleep') continue;
      chrome.scripting.executeScript({ target: { tabId: tab.id }, func: () => globalThis.EmailCodes.refresh() }).catch(() => {});
    }
  }

  globalThis.EmailCodes = Object.assign(globalThis.EmailCodes || {}, { readMailboxes, refreshMailboxes });
})();
