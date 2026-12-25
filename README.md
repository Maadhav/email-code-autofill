# Email Code Autofill

A small extension for Brave and other Chromium browsers. It finds one-time codes in your open Gmail tabs and fills them by itself when the sender's domain matches the site. You can also click its icon.

It works alongside your password manager and does not touch passwords or authenticator-app codes. So far it has been used only in Brave on a Mac, with Gmail in English.

## Before you install it

- **It reads email.** It reads what your open Gmail tabs are showing, on your own computer only. If one of them is a work mailbox, or this is a work computer, get your IT team's approval first.
- **It runs on every `https://` page**, because it has to notice a code box anywhere. The details are under "For the reviewer".
- **Filling codes automatically is a trade-off.** Anyone using your unlocked computer gets the same convenience.
- It is an unofficial personal project, provided as is. It is not connected to Google, Brave or Apple.

## Load it in Brave

1. Download the zip from **Releases** and unzip it somewhere it will stay. Brave runs the extension from that folder, so moving or deleting it breaks the extension.
2. Open `brave://extensions`.
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and choose the `email-code-autofill` folder.
5. Click the puzzle-piece icon in the toolbar and pin **Email Code Autofill**.

In Chrome, use `chrome://extensions` instead. It should work the same way, but has not been tried.

## Try it once

1. Open Gmail in a Brave tab, showing the Inbox. For several accounts, open one tab each.
2. In another tab, sign in to a site that emails you a code. Pick something low-risk first.
3. Wait a few seconds after the email arrives. The code should fill by itself, with a small note in the corner.
4. If it doesn't, click the **Email Code Autofill** icon or press Option + Shift + O. Check the sender, then click **Fill code**.

## How automatic filling decides

When a page shows an empty code box, Email Code Autofill looks for a code that has just arrived and compares the sender's main domain with the page's main domain. Sub-domains are ignored, so `mail.acme.com` matches `admin.app.acme.com`.

- **They match:** it fills the code and says who sent it.
- **They don't match:** it holds the code and says so. Click the envelope icon to decide yourself.
- **It looks like a payment:** it holds codes that seem to approve a payment, withdrawal or transfer, even when the domains match.

It never presses a button on the sign-in page, but many sites continue by themselves once the last digit is in.

A few companies use different domains for email and sign-in, such as Microsoft. The known ones are listed in `match.js`; others are held.

To limit it to certain sites, open **Details** in `brave://extensions` and change its site access.

## What to expect

- It only sees Gmail accounts that are open in a tab, and only emails from the last 15 minutes.
- Browsers slow down hidden tabs, so Gmail can show new mail late. While you wait for a code, Email Code Autofill presses Gmail's Refresh button every few seconds. That button is only there when the tab shows the Inbox, not an open email.
- If Gmail has category tabs (Primary, Updates), it sees only the one on screen.
- If the preview cuts the code off, it asks you to open the email.
- If the code box sits inside another company's frame on the page, it can't fill it. Use **Copy**.
- If the sender does not belong to the site, it warns you. Treat that as a possible fake page. No warning is not proof that a page is safe.
- If Gmail changes its page layout, the reader needs an update (`gmail-reader.js`).

## For the reviewer

| Permission | Why |
|---|---|
| `https://mail.google.com/*` | Read the inbox list and any opened email in Gmail tabs. Brave cannot limit this to part of Gmail. |
| `activeTab` | See the current page, only after a click on the icon or the shortcut. |
| `scripting` | Run the reader in Gmail and the filler in the current page. |
| All `https://` pages (content script) | Notice an empty code box and fill it. This is broad: Brave cannot limit it to sign-in pages. |

- On every `https://` page in view, a small script checks the page's input boxes every 2 seconds. It reads their names and labels, and whether the code box is empty. It does nothing else until an empty code box appears.
- While that box is showing, it asks the background worker for a matching code every 2 seconds, and gives up after 10 minutes.
- There are no network requests, storage, logging or third-party libraries. The popup's security policy also blocks connections.
- Email text is processed inside the Gmail tab. Only the code, sender, time and mailbox address leave it, and they stay inside the extension.
- A code reaches a page only when you click, or when the domains match, the code has just arrived and it does not look like a payment. A held code's digits and sender never reach the page, and the page cannot read the corner note. **Copy** puts the code on the clipboard.
- It never submits a form, and the only thing it presses in Gmail is Gmail's own Refresh button, while you are waiting for a code. If Brave has put a Gmail tab to sleep while you are waiting for a code, it reloads that tab.

| File | Job |
|---|---|
| `detect.js` | Finds the code in an email's text |
| `gmail-reader.js` | Reads emails shown in a Gmail tab |
| `match.js` | Compares sender and site, and picks the best code |
| `filler.js` | Finds and fills the code box |
| `popup.*` | The small window |
| `mail.js` | Asks the open Gmail tabs for recent codes |
| `auto.js` | Watches for an empty code box and shows the corner note |
| `background.js` | Applies the automatic rules and answers `auto.js` |

## Performance

Measured on an Apple M5 laptop on battery, in a Chromium 156 browser, with the extension's own code on mock pages. The cost of messages between tabs, and of Gmail's own refresh, is not included.

| Job | Time each | How often |
|---|---|---|
| Check a typical page (5,000 elements, 20 inputs) | 0.05 ms, or 0.17 ms while the page is changing | Every 2 seconds, only the tab in view |
| Check a huge page (50,000 elements, 300 inputs) | 0.6 to 0.9 ms | Same |
| Read a Gmail inbox of 50 emails | 0.3 ms, or 0.4 ms if every one is a code | Every 2 seconds, only while a page waits for a code |

Memory is an estimate: about 0.2 MB for each open `https://` page.

## Tests

Open `tests/index.html` in Brave. It uses made-up emails and pages only.

## Remove it

Open `brave://extensions` and click **Remove**. Nothing is left behind, because nothing is stored.

## Licence

MIT. See `LICENSE`.
