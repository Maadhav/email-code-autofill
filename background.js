// Answers one question from the page you are signing in to:
// "has a code from this site's own domain just arrived?"
'use strict';
importScripts('match.js', 'mail.js');

async function look(pageUrl, notBefore, refresh) {
  const mailboxes = await EmailCodes.readMailboxes();
  if (!mailboxes.length) return { status: 'no-gmail' };
  for (const { tab } of mailboxes) if (tab.discarded) chrome.tabs.reload(tab.id);
  if (mailboxes.every(({ tab, sees }) => sees === 'asleep' && !tab.discarded && tab.status !== 'loading')) return { status: 'asleep' };
  // Even with a code in hand: it may be from an earlier try, with a newer one on its way.
  if (refresh) EmailCodes.refreshMailboxes(mailboxes);

  const fresh = EmailCodes.rank(mailboxes.flatMap((m) => m.items), pageUrl)
    .filter((item) => item.when !== null && item.when >= notBefore);
  const matching = fresh.filter((item) => item.matches);
  const best = matching.find((item) => item.code);
  if (best) return best.money ? { status: 'money' } : { status: 'found', code: best.code, email: best.email };
  if (matching.length) return { status: 'cut-off' };
  // The page is not told who sent a held code, or what it is.
  return { status: fresh.some((item) => item.code) ? 'held' : 'waiting' };
}

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (message?.want !== 'code' || sender.id !== chrome.runtime.id || !sender.tab || sender.frameId !== 0) return undefined;
  look(sender.url, Number(message.notBefore) || Date.now(), message.refresh === true).then(reply, () => reply({ status: 'waiting' }));
  return true; // the answer comes later
});
