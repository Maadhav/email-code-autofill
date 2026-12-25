// Runs the Gmail reader and the page filler against small mock pages.
(async () => {
  const NOON = new Date(2026, 11, 24, 12, 0, 30).getTime();

  function mockPage(html) {
    return new Promise((resolve) => {
      const frame = document.createElement('iframe');
      frame.srcdoc = `<!doctype html>${html}`;
      frame.onload = () => resolve(frame);
      document.body.append(frame);
    });
  }

  // ---- Filling the code box ----
  async function tryFill(name, html, code, want) {
    const frame = await mockPage(`${html}<script>
      window.events = []; window.submitted = false;
      addEventListener('submit', (e) => { e.preventDefault(); window.submitted = true; });
      addEventListener('input', (e) => window.events.push(e.target.id));
    <\/script>`);
    const run = frame.contentWindow.eval(`(${fillCode})`);
    const shape = { length: code.replace(/-/g, '').length };
    const { score } = run(shape, null);
    const untouched = frame.contentWindow.events.length === 0;
    const filled = score >= 45 ? run(shape, code).filled : false;
    const values = Object.fromEntries([...frame.contentDocument.querySelectorAll('input')].filter((i) => i.value).map((i) => [i.id, i.value]));
    check(`fill: ${name}`, { filled, values }, { filled: Object.keys(want).length > 0, values: want });
    check(`fill: ${name}, looking alone changes nothing`, untouched, true);
    check(`fill: ${name}, never submits`, frame.contentWindow.submitted, false);
    frame.remove();
  }

  const six = (extra = '') => Array.from({ length: 6 }, (_, i) => `<input id="d${i}" maxlength="1" inputmode="numeric" ${extra}>`).join('');
  const spread = { d0: '4', d1: '8', d2: '2', d3: '9', d4: '1', d5: '3' };

  await tryFill('standard code box', '<form><input id="a" type="email"><input id="b" autocomplete="one-time-code"><button>Go</button></form>', '482913', { b: '482913' });
  await tryFill('named box', '<form><input id="a" name="username"><input id="b" name="otpCode"><button>Go</button></form>', '482913', { b: '482913' });
  await tryFill('labelled box', '<form><label for="b">Enter the verification code sent to your email</label><input id="b"></form>', '482913', { b: '482913' });
  await tryFill('six single boxes', `<form>${six()}</form>`, '482913', spread);
  await tryFill('single boxes, letters with dash', `<form>${six()}</form>`, 'XKT-9QF', { d0: 'X', d1: 'K', d2: 'T', d3: '9', d4: 'Q', d5: 'F' });
  await tryFill('six boxes but an eight-digit code', `<form>${six()}</form>`, '10293847', {});
  await tryFill('box too short for the dash', '<input id="b" name="code" maxlength="6">', 'XKT-9QF', { b: 'XKT9QF' });
  await tryFill('number box keeps leading zeros', '<input id="b" type="number" name="pin">', '004210', { b: '004210' });
  await tryFill('hidden code box is skipped', '<input id="a" name="otp" style="display:none"><input id="b" name="code">', '482913', { b: '482913' });
  await tryFill('password box is left alone', '<form><input id="a" name="email"><input id="b" type="password" name="password"></form>', '482913', {});
  await tryFill('card security code is left alone', '<label>Security code (CVV)<input id="a" name="cvv"></label><label>Security code<input id="b" autocomplete="cc-csc"></label>', '4829', {});
  await tryFill('promo, postal and country codes are left alone', '<input id="a" name="promoCode"><input id="b" placeholder="Postal code"><input id="c" name="countryCode">', '482913', {});
  await tryFill('phone, email and search are left alone', '<input id="a" name="phone" inputmode="numeric" maxlength="6"><input id="b" type="search" name="code"><input id="c" name="email">', '482913', {});

  // ---- Looking before the code is known (automatic sites) ----
  async function look(name, html, want) {
    const frame = await mockPage(html);
    const { score, empty } = frame.contentWindow.eval(`(${fillCode})`)(null, null);
    check(`look: ${name}`, { certain: score >= 80, empty }, want);
    frame.remove();
  }
  await look('one box styled as six', '<input autocomplete="one-time-code" inputmode="numeric" maxlength="6">', { certain: true, empty: true });
  await look('six boxes', six(), { certain: true, empty: true });
  await look('half typed', '<input autocomplete="one-time-code" maxlength="6" value="48">', { certain: true, empty: false });
  await look('half typed in six boxes', six().replace('id="d0"', 'id="d0" value="4"'), { certain: true, empty: false });
  await look('vague box is not enough', '<input name="code">', { certain: false, empty: true });
  await look('email and password only', '<input type="email" name="email"><input type="password" name="password">', { certain: false, empty: true });

  // ---- Reading Gmail ----
  const row = ({ email, name, subject, preview, time, tip = '' }) => `<tr class="zA zE" role="row">
    <td class="yX"><div class="yW"><span class="zF" email="${email}" name="${name}">${name}</span></div></td>
    <td><div class="y6"><span class="bog">${subject}</span></div><span class="y2"> - ${preview}</span></td>
    <td class="xW"><span title="${tip}">${time}</span></td></tr>`;
  const inbox = (...rows) => `<title>Inbox (3) - me@work.test - Work Mail</title><table>${rows.map(row).join('')}</table>`;

  async function readMock(html, before = '') {
    const frame = await mockPage(html);
    if (before) frame.contentWindow.eval(before);
    const original = frame.contentDocument.body.innerHTML;
    const result = EmailCodes.read(NOON, frame.contentDocument);
    check('reading leaves Gmail unchanged', frame.contentDocument.body.innerHTML === original, true);
    frame.remove();
    return result;
  }

  const acme = { email: 'No-Reply@Acme.com', name: 'Acme', subject: 'Sign in to Acme', preview: 'Your verification code is 482913. It expires soon.', time: '11:58 AM' };
  const shop = { email: 'orders@shop.test', name: 'Shop', subject: 'Order 559201 confirmed', preview: 'Order number: 559201', time: '11:59 AM' };
  const old = { ...acme, email: 'old@old.test', time: '9:10 AM' };
  const yesterday = { ...acme, email: 'old@old.test', time: 'Dec 23', tip: 'Wed, Dec 23, 2026, 11:58 AM' };
  const cut = { ...acme, preview: 'Hello, we received a request to sign in…', subject: 'Your verification code' };

  const list = await readMock(inbox(shop, acme, old, yesterday));
  check('inbox: only the recent code, with who and where', list, {
    account: 'me@work.test', sees: 'emails',
    items: [{ code: '482913', money: false, when: new Date(2026, 11, 24, 11, 58).getTime(), account: 'me@work.test', email: 'no-reply@acme.com', name: 'Acme' }],
  });
  check('inbox: cut-off preview is flagged, not guessed', (await readMock(inbox(cut))).items.map((i) => i.code), [null]);
  check('empty inbox', await readMock(inbox()), { account: 'me@work.test', sees: 'nothing', items: [] });

  const opened = await readMock(`<title>Your verification code - me@work.test - Work Mail</title><h2 class="hP">Your verification code</h2>
    <div class="adn"><span class="gD" email="no-reply@acme.com" name="Acme">Acme</span><span class="g3" title="Dec 24, 2026, 11:50 AM">11:50 AM (10 minutes ago)</span><div class="a3s"><p>Use this code to sign in:</p><p>111222</p></div></div>
    <div class="adn"><span class="gD" email="no-reply@acme.com" name="Acme">Acme</span><span class="g3" title="Dec 24, 2026, 11:59 AM">11:59 AM (1 minute ago)</span><div class="a3s"><p>Use this code to sign in:</p><p>482913</p></div></div>`);
  check('opened email: newest message first', opened.items.map((i) => i.code), ['482913', '111222']);
  check('spam folder is ignored', (await readMock(inbox(acme), "location.hash = '#spam'")).items, []);

  // ---- Refreshing Gmail ----
  async function tryRefresh(name, html, want) {
    const frame = await mockPage(`${html}<script>window.pressed = [];
      addEventListener('click', (e) => window.pressed.push(e.target.closest('[role=button]').id));<\/script>`);
    const result = EmailCodes.refresh(frame.contentDocument);
    check(`refresh: ${name}`, { result, pressed: frame.contentWindow.pressed }, { result: want.length > 0, pressed: want });
    frame.remove();
  }
  const others = ['Archive', 'Report spam', 'Delete', 'Mark as read', 'More email options'].map((l, i) => `<div role="button" id="x${i}" act="${i + 7}" aria-label="${l}"><div class="asa"></div></div>`).join('');
  await tryRefresh('presses only Refresh', `${others}<div role="button" id="r" act="20" aria-label="Refresh"><div class="asf"></div></div>${others}`, ['r']);
  await tryRefresh('another language', `${others}<div role="button" id="r" act="20" aria-label="Actualiser"><div class="asf"></div></div>`, ['r']);
  await tryRefresh('no Refresh button: presses nothing', others, []);
  await tryRefresh('one marker alone is not enough', '<div role="button" id="a" act="20" aria-label="Delete"></div><div role="button" id="b" aria-label="Delete"><div class="asf"></div></div>', []);
  await tryRefresh('a longer label is not enough', '<div role="button" id="a" aria-label="Refresh and delete"></div>', []);

  document.getElementById('summary').textContent = `${passed} passed, ${failures.length} failed`;
  document.getElementById('failures').textContent = failures.join('\n');
})().catch((error) => {
  document.getElementById('summary').textContent = `Tests stopped: ${error.message}`;
});
