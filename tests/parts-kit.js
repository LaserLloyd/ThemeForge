/* Checks of the parts menus, panes, lock, lists, picker, files, live, forms and board.
   tests/runtime.html runs them after tests/parts.js, with the same env. */
window.partsKit = async function (env) {
  'use strict';
  const { check, tick, load, real } = env;
  const at = (n) => { const r = n.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  let w, d, UI;
  const point = (node, type, x, y, more = {}) => node.dispatchEvent(new w.PointerEvent(type, Object.assign({ bubbles: true, composed: true, cancelable: true, pointerId: 1, pointerType: 'mouse', button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: x, clientY: y }, more)));
  const drag = (node, from, to, more) => { point(node, 'pointerdown', from[0], from[1], more); point(node, 'pointermove', (from[0] + to[0]) / 2, (from[1] + to[1]) / 2, more); point(node, 'pointermove', to[0], to[1], more); point(node, 'pointerup', to[0], to[1], more); };
  const key = (node, k, more = {}) => node.dispatchEvent(new w.KeyboardEvent('keydown', Object.assign({ key: k, bubbles: true, composed: true, cancelable: true }, more)));
  const type = (field, value) => { field.value = value; field.dispatchEvent(new w.Event('input', { bubbles: true })); };
  const open = async (body, parts, more = {}) => {
    if (w && env.done) env.done(w);
    const clean = more.keep ? undefined : (win) => { try { win.localStorage.clear(); } catch (e) { /* none */ } };
    w = await load(body, Object.assign({ parts, before: clean }, more)); d = w.document; UI = w.UIComponents;
  };

  /* ---- Lock ---- */
  await open('<main><button id="b">app</button></main>', ['lock']);
  const L = () => d.querySelector('.ui-lock');
  const F = () => L().querySelector('.ui-lock__field');
  const note = () => L().querySelector('.ui-lock__note').textContent;
  let asked = [], reply = () => ({ ok: false }), opened = 0;
  let lock = UI.lock({ length: 4, remember: true, verify: async (secret, more) => { asked.push([secret, more.remember]); return reply(secret); }, onUnlock: () => { opened++; } });
  check('lock: it covers the page', [L().open, lock.locked, d.documentElement.hasAttribute('data-ui-locked')], [true, true, true]);
  check('lock: a second call gives the same one', UI.lock({ verify: () => true }) === lock, true);
  [...L().querySelectorAll('.ui-lock__key')].slice(0, 4).forEach((b) => b.click());
  await tick(20);
  check('lock: the last digit sends it, a wrong one is said and cleared', [asked, note() !== '', F().value], [[['1234', false]], true, '']);
  L().close(); await tick(20);
  check('lock: closing it from elsewhere opens it again', L().open, true);
  const gone = new w.Event('cancel', { cancelable: true }); L().dispatchEvent(gone);
  check('lock: Escape and Back do not close it', gone.defaultPrevented, true);
  reply = () => ({ ok: false, retryAfter: 1 });
  type(F(), '９９９９'); await tick(20);
  check('lock: full-width digits count; after too many tries it waits', [asked[1][0], F().disabled, /0:01/.test(note())], ['9999', true, true]);
  await tick(1300);
  check('lock: ... and lets go again', [F().disabled, note()], [false, '']);
  reply = () => { throw new Error('no'); };
  const hush = w.console.error; w.console.error = () => {};
  type(F(), '1111'); await tick(20); w.console.error = hush;
  check('lock: a server that does not answer is not a wrong PIN', [note() !== '', F().value], [true, '1111']);
  reply = () => ({ ok: false, length: 6 }); type(F(), '1111'); await tick(20);
  check('lock: a PIN with a new length can be typed', [F().maxLength, L().querySelectorAll('.ui-lock__dots i').length], [6, 6]);
  reply = () => ({ ok: false, length: 4 }); type(F(), '111111'); await tick(20);
  L().querySelector('[name="remember"]').checked = true;
  reply = (secret) => secret === '4321';
  type(F(), '4321'); await tick(20);
  check('lock: the right one opens it', [asked[asked.length - 1], L(), lock.locked, opened, d.documentElement.hasAttribute('data-ui-locked')], [['4321', true], null, false, 1, false]);
  check('lock: the PIN is nowhere in the page or its storage', [d.documentElement.outerHTML.includes('4321'), JSON.stringify(w.localStorage).includes('4321')], [false, false]);
  const answer = (status, body, after) => { w.fetch = async (url, o) => { asked = [url, o.method, JSON.parse(o.body)]; return { ok: status < 300, status, headers: { get: (h) => (h === 'Retry-After' ? after : null) }, json: async () => body }; }; };
  const verify = UI.lock.server('/api/unlock');
  answer(200, { ok: true });
  check('lock: 200 opens', [(await verify('1', { remember: true })).ok, asked], [true, ['/api/unlock', 'POST', { pin: '1', remember: true }]]);
  answer(401, {}); check('lock: 401 does not', (await verify('1', {})).ok, false);
  answer(429, {}, '30'); check('lock: 429 says how long', (await verify('1', {})).retryAfter, 30);
  answer(200, { ok: false }); check('lock: nor 200 with ok: false', (await verify('1', {})).ok, false);
  answer(500, {}); check('lock: another answer is a fault, not a wrong PIN', await verify('1', {}).then(() => 'answer', () => 'fault'), 'fault');
  /* lock: a user name, its own word on the button, and a PIN not to be saved */
  asked = [];
  const two = UI.lock({ length: 4, userField: 'Who', openLabel: 'Enter the app', save: false, verify: async (secret, more) => { asked.push([secret, more.user]); return false; } });
  const who = L().querySelector('.ui-lock__user');
  check('lock: an empty user name takes the focus, and the button says what the app says', [d.activeElement === who, L().querySelector('label[for="' + who.id + '"]').textContent, who.getAttribute('autocomplete'), L().querySelector('.ui-lock__go').textContent], [true, 'Who', 'username', 'Enter the app']);
  type(F(), '1234'); await tick(20);
  check('lock: a full PIN waits for the name', [asked.length, F().value], [0, '1234']);
  who.focus(); key(who, '7'); L().querySelector('.ui-lock__go').click(); await tick(20);
  check('lock: ... nothing is sent without one, and a digit typed there is not the PIN\'s', [asked.length, F().value, who.getAttribute('aria-invalid'), note()], [0, '1234', 'true', 'Who']);
  type(who, ' ann '); F().focus(); await tick(20);
  check('lock: ... and it goes when the name is there', asked, [['1234', 'ann']]);
  const masks = w.CSS.supports('-webkit-text-security', 'disc');
  check('lock: save: false leaves a password manager nothing to take, and the field is masked', [F().autocomplete, L().querySelectorAll('input[autocomplete="current-password"], input[aria-hidden]').length, F().hasAttribute('data-1p-ignore'), F().type, F().style.getPropertyValue('-webkit-text-security')], ['off', 0, true, masks ? 'text' : 'password', masks ? 'disc' : '']);
  type(who, ''); type(F(), '1234'); who.focus(); type(who, 'bob'); L().querySelector('.ui-lock__go').focus(); await tick(20); L().querySelector('.ui-lock__go').click(); await tick(20);
  check('lock: ... leaving the name for the button sends once', asked.slice(1), [['1234', 'bob']]);
  const copied = new w.Event('copy', { bubbles: true, cancelable: true }); F().dispatchEvent(copied); check('lock: a masked PIN cannot be copied', copied.defaultPrevented, masks);
  two.unlock();
  UI.lock({ userField: true, user: 'ann', verify: () => true });
  check('lock: a name that is there leaves the focus to the secret', [d.activeElement === F(), L().querySelector('.ui-lock__user').value, L().querySelector('.ui-lock__label').textContent, F().type], [true, 'ann', 'User name', 'password']);
  type(F(), 'x1'); L().querySelector('.ui-lock__go').click(); await tick(20);
  asked = []; const alone = UI.lock({ kind: 'password', userField: true, userOptional: true, verify: (secret, more) => { asked.push([secret, more.user]); return false; } }), maybe = L().querySelector('.ui-lock__user');
  const begins = d.activeElement === F(); maybe.focus(); L().querySelector('form').requestSubmit(); const goes = d.activeElement === F(); type(F(), 'key'); L().querySelector('.ui-lock__go').click(); await tick(20);
  type(F(), 'key'); type(maybe, 'ann'); L().querySelector('.ui-lock__go').click(); await tick(20);
  check('lock: a name that may stay empty: verify gets it empty and decides', [begins, goes, asked], [true, true, [['key', ''], ['key', 'ann']]]); alone.unlock(); asked = [];
  const both = UI.lock({ length: 4, userField: true, userOptional: true, verify: (secret, more) => { asked.push([secret, more.user]); return false; } }); type(F(), '1234'); await tick(20); const early = asked.length;
  L().querySelector('.ui-lock__go').click(); await tick(20); type(L().querySelector('.ui-lock__user'), 'ann'); type(F(), '4321'); await tick(20);
  check('lock: ... a PIN of a known length waits for the button without a name, and goes by itself with one', [early, asked], [0, [['1234', ''], ['4321', 'ann']]]); both.unlock(); asked = [];
  answer(200, { ok: true });
  await UI.lock.server('/api/unlock', { userField: 'login' })('1', { remember: false, user: 'ann' });
  check('lock: the server is sent the name', asked[2], { pin: '1', login: 'ann', remember: false });
  let locked = 0;
  const auto = UI.autoLock({ minutes: 60, onLock: () => { locked++; } });
  auto.now(); auto.now();
  check('lock: locks once', locked, 1);
  auto.start(); auto.now(); check('lock: ... and again once it is started again', locked, 2);
  const slow = UI.lock({ length: 4, userField: true, user: 'ann', verify: () => ({ ok: false, retryAfter: 1 }) }); type(F(), '1234'); await tick(20);
  const other = L().querySelector('.ui-lock__user'); other.focus(); for (let i = 0; i < 40 && F().disabled; i++) await tick(100); check('lock: when the wait is over the focus stays where a name is being typed', [d.activeElement === other, F().disabled], [true, false]); slow.unlock();
  if (real) {
    const page = d.createElement('div'); d.body.append(page);
    UI.lock({ mount: page, kind: 'password', verify: () => true });
    check('lock: as a page of its own, for a password', [!!page.querySelector('.ui-lock--page input[type=password]'), !!page.querySelector('.ui-lock__keys')], [true, false]);
  }

  /* ---- Menus ---- */
  await open('<button id="b">menu</button><ul id="l"><li data-id="1">one</li></ul><input id="f">', ['menus']);
  const rows = () => [...d.querySelectorAll('.ui-menu--made [role^="menuitem"]')].filter((n) => !n.closest('[hidden]'));
  const text = (n) => (n.querySelector('.ui-menu__label') || n).textContent.trim();
  let ran = [];
  const items = [{ label: 'Rename', run: () => ran.push('rename') }, '-', { label: 'Move', items: [{ label: 'Here', run: () => ran.push('here') }] }, { label: 'Shown', checked: true, stay: true, run: (on) => ran.push('shown ' + on) }, { label: 'Off', disabled: true, run: () => ran.push('off') }];
  UI.menu(items, { at: d.getElementById('b') });
  await tick(30);
  check('menus: one row for each item', rows().map(text).filter((s) => ['Rename', 'Shown', 'Off'].includes(s)), ['Rename', 'Shown', 'Off']);
  const row = (name) => rows().find((n) => n.textContent.includes(name));
  row('Shown').click();
  check('menus: a tick changes and the menu stays', [ran, row('Shown') && row('Shown').getAttribute('aria-checked')], [['shown false'], 'false']);
  row('Move').click(); await tick(30);
  check('menus: a second level opens in place', !!row('Here'), true);
  row('Here').click(); await tick(50);
  check('menus: a press runs it and closes the menu', [ran.pop(), rows().length], ['here', 0]);
  const off = UI.contextMenu(d.getElementById('l'), (e, el) => (el.closest('[data-id]') ? [{ label: 'Open ' + el.closest('[data-id]').dataset.id, run: () => ran.push('open') }] : null));
  const ask = (node) => { const e = new w.MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 20, clientY: 40 }); node.dispatchEvent(e); return e.defaultPrevented; };
  check('menus: a right click opens it for the row', [ask(d.querySelector('li')), (await tick(30), rows().map(text))], [true, ['Open 1']]);
  key(rows()[0], 'Escape'); await tick(50);
  if (real) check('menus: Escape closes it', rows().length, 0);
  check('menus: where there is nothing to offer the browser keeps its own', ask(d.getElementById('l')), false);
  off(); check('menus: taken off again', ask(d.querySelector('li')), false);

  {
    const b = d.getElementById('b'), list = [{ label: 'One', run() {} }], toggle = () => UI.menu(list, { at: b });
    const press = (n) => { n.dispatchEvent(new w.PointerEvent('pointerdown', { bubbles: true, pointerId: 1, pointerType: 'mouse', button: 0 })); n.dispatchEvent(new w.PointerEvent('pointerup', { bubbles: true, pointerId: 1, pointerType: 'mouse' })); n.click(); };
    b.addEventListener('click', toggle);
    press(b); await tick(30); const first = rows().length;
    press(b); await tick(50); check('menus: a second press on its button closes it', [first, rows().length], [1, 0]);
    press(b); await tick(30); check('menus: ... and a third opens it', rows().length, 1);
    key(rows()[0], 'Escape'); await tick(50); b.removeEventListener('click', toggle);
    const close = UI.contextMenu(d.getElementById('l'), () => list);
    ask(d.querySelector('li')); await tick(30);
    d.querySelector('li').dispatchEvent(new w.PointerEvent('pointerup', { bubbles: true, pointerId: 1, pointerType: 'mouse', button: 2 })); await tick(30);
    check('menus: letting go of the right button leaves the menu', rows().length, 1);
    d.getElementById('f').dispatchEvent(new w.PointerEvent('pointerdown', { bubbles: true, pointerId: 1, pointerType: 'mouse', button: 0 })); await tick(50);
    check('menus: a press elsewhere closes it', rows().length, 0);
    close();
  }

  const C = UI.commands;
  C.add({ id: 'new', label: 'New note', keys: 'mod+shift+y', run: () => ran.push('new') });
  C.add({ id: 'go', label: 'Go inbox', keys: 'g i', run: () => ran.push('inbox') });
  C.add({ id: 'hid', label: 'Never', keys: 'x', when: () => false, run: () => ran.push('never') });
  ran = [];
  key(d.body, 'y', { ctrlKey: true, shiftKey: true, code: 'KeyY' }); key(d.body, 'Y', { metaKey: true, shiftKey: true, code: 'KeyY' });
  check('menus: a shortcut runs its command, on this system only once', ran, ['new']);
  key(d.body, 'g', { code: 'KeyG' }); key(d.body, 'i', { code: 'KeyI' });
  check('menus: two keys one after the other', ran, ['new', 'inbox']);
  key(d.getElementById('f'), 'g', { code: 'KeyG' }); key(d.getElementById('f'), 'i', { code: 'KeyI' }); key(d.body, 'x', { code: 'KeyX' });
  check('menus: not while typing, and not when it does not apply', ran.length, 2);
  let chosen;
  UI.pick({ label: 'Model', items: [{ id: 'a', label: 'Alpha' }, { id: 'b', label: 'Beta', words: 'second' }] }).then((i) => { chosen = i; });
  await tick(50);
  const box = d.querySelector('.ui-palette input, .ui-pick input, dialog input');
  type(box, 'second'); await tick(50);
  key(box, 'Enter'); await tick(50);
  check('menus: search and choose with the keyboard', chosen && chosen.id, 'b');
  const found = () => [...d.querySelectorAll('dialog.ui-pick [role=option] .ui-menu__text')].map((x) => x.textContent);
  const none = () => { const p = d.querySelector('.ui-pick__none'); return p && p.textContent; };
  const grouped = [{ id: 'sync', label: 'Sync', group: 'Actions' }, { id: 'quit', label: 'Quit', group: 'Actions' }, { id: 'ion', label: 'Ion drive', group: 'Tools' }];
  UI.pick({ items: grouped }).then((i) => { chosen = i; });
  let field = d.querySelector('dialog.ui-pick input');
  type(field, 'ion'); const named = found();
  type(field, 'action'); const heading = found();
  key(field, 'ArrowDown'); key(field, 'Enter'); await tick(50);
  check('menus: a group name matches only when nothing else does', [named, heading, chosen && chosen.id], [['Ion drive'], ['Sync', 'Quit'], 'quit']);
  C.add({ id: 'p1', label: 'Sync now', group: 'Actions', run: () => ran.push('sync') });
  ran = []; const palette = C.open({ source: async () => [{ id: 'p2', label: 'Ionise', run: () => ran.push('ionise') }] }); await tick(50);
  field = d.querySelector('dialog.ui-pick input'); type(field, 'ion'); await tick(30); key(field, 'Enter');
  check('menus: the palette runs what was named and found by the source, not the first of a group', [await Promise.race([palette, tick(100).then(() => 'open')]), ran], ['p2', ['ionise']]);
  {
    C.run('p1'); const heads = () => [...d.querySelectorAll('dialog.ui-pick .ui-menu__label')].map((x) => x.textContent), look2 = async (more, text) => { const p = C.open(more); await tick(30); const f = d.querySelector('dialog.ui-pick input'); if (text) type(f, text); const got = [heads().includes('Recent'), found().includes('Sync now')]; key(f, 'Escape'); d.querySelector('dialog.ui-pick') && d.querySelector('dialog.ui-pick').close(); await p; return got; };
    check('menus: the used ones stand under Recent, which is a heading and no search key', [await look2({}), await look2({}, 'recent'), await look2({}, 'actions')], [[true, true], [false, false], [true, true]]);
    check('menus: ... and is left out when asked', [await look2({ recent: false }), await look2({ recent: 0 }), await look2({ recent: 1 })], [[false, true], [false, true], [true, true]]);
  }
  let arrive, fail;
  UI.pick({ items: grouped, source: () => new Promise((yes, no) => { arrive = yes; fail = no; }) }).then((i) => { chosen = i; });
  field = d.querySelector('dialog.ui-pick input');
  type(field, 'action'); const before = [found(), none()];
  chosen = undefined; key(field, 'Enter');
  arrive([{ id: 's', label: 'Action plan' }]); await tick(30);
  check('menus: a group does not stand in while the source is asked, nor beside what it gives', [before, chosen, found()], [[[], 'Searching'], undefined, ['Action plan']]);
  type(field, 'actions'); arrive([]); await tick(30);
  const after = found();
  type(field, 'zzz'); const asking = none(); arrive([]); await tick(30);
  check('menus: ... it does once the source gave nothing, and nothing found is said only then', [after, asking, none()], [['Sync', 'Quit'], 'Searching', 'Nothing matches “zzz”.']);
  const said = w.console.error; w.console.error = () => {};
  type(field, 'actions'); fail(new Error('down')); await tick(30); w.console.error = said;
  check('menus: ... and when the source fails', found(), ['Sync', 'Quit']);
  key(field, 'Enter'); await tick(50);
  check('menus: ... and Enter takes it', chosen && chosen.id, 'sync');

  /* ---- Panes ---- */
  await open('<div id="s" data-ui-split="mail" data-size="300" data-min="200" data-fold style="height:300px"><nav>list</nav><main><h2>mail</h2></main></div><dialog id="g" class="ui-dialog" data-ui-resizable="set"><p>x</p></dialog>', ['layers', 'panes'], { width: 1000 });
  const P = UI.split.sums;
  const O = { min: 200, max: 0, rest: 240, fold: true };
  check('panes: the size stays between its least and what the other needs', [P.splitSize(50, 1000, O), P.splitSize(150, 1000, O), P.splitSize(400, 1000, O), P.splitSize(2000, 1000, O)], [0, 200, 400, 760]);
  check('panes: an edge pulled', [P.pull({ w: 400, h: 300 }, 'se', 50, 20, { minWidth: 200, minHeight: 200, maxW: 900, maxH: 900 }), P.pull({ w: 400, h: 300 }, 'nw', 50, 20, { centred: true, minWidth: 200, minHeight: 200, maxW: 900, maxH: 900 })], [{ w: 450, h: 320 }, { w: 300, h: 260 }]);
  let sp = UI.split(d.getElementById('s')), bar = d.querySelector('#s [role="separator"]');
  key(bar, 'ArrowRight');
  check('panes: arrows move the divider', [sp.size, bar.getAttribute('aria-valuenow')], [316, '316']);
  key(bar, 'Enter'); check('panes: Enter folds it away', [sp.folded, d.querySelector('nav').hasAttribute('data-ui-off')], [true, true]);
  key(bar, 'Enter'); check('panes: ... and brings it back as it was', [sp.folded, sp.size], [false, 316]);
  sp.set(420);
  if (real) {
    const [x, y] = at(bar);
    drag(bar, [x, y], [x + 40, y]);
    check('panes: dragged', sp.size, 460);
    check('panes: the pane is as wide as it says', Math.abs(d.querySelector('nav').getBoundingClientRect().width - 460) < 2, true);
    const g = d.getElementById('g'); g.showModal(); await tick(50);
    const rs = UI.resizable(g); rs.set(500, 420); await tick(500);   // it grows as it opens
    check('panes: a dialog takes a size', Math.round(g.getBoundingClientRect().width), 500);
    rs.set(9000, 9000); await tick(30);
    check('panes: ... and never leaves the page', g.getBoundingClientRect().right <= 1000 && g.getBoundingClientRect().bottom <= 600, true);
    g.close();
    await open('<div id="s" data-ui-split="mail" data-size="300" data-min="200" style="height:300px"><nav>list</nav><main><h2>mail</h2></main></div>', ['layers', 'panes'], { width: 1000, keep: true });
    check('panes: the size is remembered', UI.split(d.getElementById('s')).size, 460);
    await open('<div id="s" data-ui-split="mail" style="height:300px"><nav>list</nav><main><h2>mail</h2></main></div>', ['layers', 'panes'], { phone: true });
    sp = UI.split(d.getElementById('s')); await tick(50);
    const seen = () => [...d.querySelectorAll('#s > nav, #s > main')].filter((n) => n.getBoundingClientRect().width > 0 && w.getComputedStyle(n).display !== 'none').map((n) => n.tagName);
    check('panes: a phone shows one at a time', seen(), ['NAV']);
    sp.show('second'); check('panes: the other when asked', seen(), ['MAIN']);
    await tick(60); w.history.back(); await tick(300);
    check('panes: Back returns to the list', seen(), ['NAV']);
  }

  /* ---- Lists and tables ---- */
  await open('<ul id="a" data-ui-sortable data-group="g">' + ['one', 'two', 'three'].map((n) => '<li data-id="' + n + '" tabindex="0" style="height:40px">' + n + '</li>').join('') + '</ul><ul id="z" data-group="g" style="min-height:40px"></ul>' +
    '<input id="q" type="search"><table data-ui-table="t" data-filter="#q"><thead><tr><th data-sort>Name</th><th data-sort="number" data-first="desc">Size</th><th>Note</th></tr></thead><tbody><tr><td>b10</td><td>5</td><td>x</td></tr><tr><td>b9</td><td></td><td>y</td></tr><tr><td>a</td><td>1,200</td><td>x</td></tr></tbody></table>', ['layers', 'lists']);
  const S = UI.sortable.sums, boxes = [0, 1, 2].map((n) => ({ left: 0, top: n * 40, width: 100, height: 40 }));
  check('lists: the place between two rows', [S.slot(boxes, 50, 5), S.slot(boxes, 50, 30), S.slot(boxes, 50, 75), S.slot(boxes, 50, 500), S.slot([], 0, 0)], [0, 1, 2, 3, 0]);
  check('lists: ... with one left, above or below it in a column, before or behind it in a row', [S.slot([boxes[0]], 10, boxes[0].top + boxes[0].height, false, false), S.slot([boxes[0]], boxes[0].left + boxes[0].width, boxes[0].top, false, false), S.slot([boxes[0]], boxes[0].left + boxes[0].width, boxes[0].top, false, true)], [1, 0, 1]);
  const list = d.getElementById('a'), so = UI.sortable(list);
  UI.sortable(d.getElementById('z'), { group: 'g' });
  const li = (id) => d.querySelector('[data-id="' + id + '"]');
  let heard = 0; list.addEventListener('ui-sort', () => heard++);
  li('three').focus(); key(li('three'), 'ArrowUp', { altKey: true });
  check('lists: Alt and an arrow moves a row, which keeps the focus', [so.order(), heard, d.activeElement === li('three')], [['one', 'three', 'two'], 1, true]);
  key(li('three'), 'ArrowUp'); check('lists: an arrow alone does not', so.order(), ['one', 'three', 'two']);
  if (real) {
    drag(li('one'), at(li('one')), [at(li('two'))[0], at(li('two'))[1] + 12]);
    check('lists: dragged to the end', so.order(), ['three', 'two', 'one']);
    drag(li('one'), at(li('one')), at(d.getElementById('z')));
    check('lists: and into the other list', [so.order(), li('one').parentNode.id, d.querySelectorAll('.ui-sort__ghost').length], [['three', 'two'], 'z', 0]);
    point(li('two'), 'pointerdown', ...at(li('two'))); point(li('two'), 'pointermove', at(li('two'))[0], at(li('two'))[1] - 60);
    key(d.body, 'Escape'); point(li('two'), 'pointerup', at(li('two'))[0], at(li('two'))[1] - 60);
    check('lists: Escape gives it up', so.order(), ['three', 'two']);
  }
  const names = () => [...d.querySelectorAll('tbody tr')].filter((r) => !r.hidden).map((r) => r.cells[0].textContent).join();
  const heads = d.querySelectorAll('th .ui-table__sort');
  heads[0].click(); check('lists: a column sorts as people count', names(), 'a,b9,b10');
  heads[0].click(); check('lists: and the other way', [names(), d.querySelector('th').getAttribute('aria-sort')], ['b10,b9,a', 'descending']);
  heads[1].click(); check('lists: numbers, largest first, empty ones last', names(), 'a,b10,b9');
  heads[1].click(); check('lists: ... empty ones last again', names(), 'b10,a,b9');
  type(d.getElementById('q'), 'X b'); check('lists: every word has to be there', names(), 'b10');
  type(d.getElementById('q'), '');
  const tb = UI.table(d.querySelector('table')); tb.destroy(); type(d.getElementById('q'), 'zzz'); check('lists: taken apart, a table filters no more', names() !== '', true); type(d.getElementById('q'), '');
  UI.table(d.querySelector('table')).show('Note', false);
  check('lists: a column put away', [...d.querySelectorAll('tr')].every((r) => r.cells[2].hidden), true);
  so.move('three', 0); check('lists: moved by its name', so.order()[0], 'three');

  if (real) {
    await open('<ul id="gr" style="display:grid;grid-template-columns:repeat(3,60px);padding:0;list-style:none">' + [0, 1, 2, 3, 4, 5, 6].map((n) => '<li data-id="' + n + '" tabindex="0" style="height:40px">' + n + '</li>').join('') + '</ul>', ['layers', 'lists']);
    const gl = d.getElementById('gr'), g = UI.sortable(gl), cell = (n) => d.querySelector('#gr [data-id="' + n + '"]');
    const press = (n, k) => { key(cell(n), k, { altKey: true }); return g.order().join(''); };
    check('lists: in a grid Alt+Down goes a row down, and Alt+Up back', [press(1, 'ArrowDown'), press(1, 'ArrowUp')], ['0234156', '0123456']);
    check('lists: ... to the last place of a short last row', press(5, 'ArrowDown'), '0123465');
    check('lists: ... and nowhere past the first or last row', [press(2, 'ArrowUp'), press(5, 'ArrowDown')], ['0123465', '0123465']);
    check('lists: ... side to side one place', press(0, 'ArrowRight'), '1023465');
    gl.dir = 'rtl'; check('lists: ... the other way round in RTL', [press(0, 'ArrowRight'), press(0, 'ArrowDown')], ['0123465', '1230465']);
  }

  await open('<ul id="k" style="padding:0"><li data-id="a" tabindex="0">a<input></li><li data-id="b" tabindex="0">b</li><li data-id="c" tabindex="0">c</li></ul><div class="bin" data-name="One">1</div><div class="bin" style="display:none">gone</div><div class="bin no">no</div><div class="bin" aria-label="Two">2</div>', ['layers', 'lists']);
  {
    const row = (x) => d.querySelector('#k [data-id="' + x + '"]'), bins = d.querySelectorAll('.bin'); let chosen = [], got = [], done = null;
    const kl = UI.sortable(d.getElementById('k'), { selected: () => chosen, onto: '.bin', filter: (el, to) => !to.matches('.no'), onDrop: (x) => { got.push([x.ids.join(''), x.target.textContent]); if (done) return done(x); } });
    const marked = () => [...d.querySelectorAll('[data-ui-onto]')].map((n) => n.textContent).join(), heard = async () => { await tick(350); return [...d.querySelectorAll('[aria-live]')].map((n) => n.textContent).join(''); };
    const enter = (x) => key(row(x), 'Enter', { altKey: true });
    chosen = [row('b'), row('c')]; row('b').focus(); enter('b');
    const first = [marked(), await heard(), row('b').getAttribute('aria-keyshortcuts')];
    key(row('b'), 'ArrowDown'); const second = [marked(), await heard()]; key(row('b'), 'ArrowDown'); const round = marked(); key(row('b'), 'End');
    check('lists: Alt+Enter chooses a target, the arrows go through the visible and allowed ones', [first, second, round, marked()], [['1', 'One, 1 of 2. Arrows choose where to drop, Enter drops, Escape cancels', 'Alt+Enter'], ['2', 'Two, 2 of 2'], '1', '2']);
    key(row('b'), 'Escape'); check('lists: ... Escape cancels, and says so', [marked(), await heard(), got.length, d.activeElement === row('b')], ['', 'Not dropped', 0, true]);
    done = (x) => x.items.forEach((n) => n.remove()); enter('b'); key(row('b'), 'ArrowRight'); key(row('b'), 'Enter');
    check('lists: ... Enter drops all the selected rows, and the focus goes to a row that is left', [got, marked(), await heard(), d.activeElement && d.activeElement.dataset.id], [[['bc', '2']], '', 'Dropped onto Two', 'a']);
    enter('a'); d.querySelector('#k input').focus(); const left = marked(); key(d.querySelector('#k input'), 'Enter', { altKey: true });
    check('lists: ... focus going elsewhere cancels, and a field keeps the key', [left, marked(), got.length], ['', '', 1]);
    chosen = []; done = async (x) => { await tick(20); x.items.forEach((n) => n.remove()); }; row('a').focus(); enter('a'); key(row('a'), 'Enter'); await tick(80);
    check('lists: ... rows taken later, by a promise: the focus goes to the empty list', [got.length, d.activeElement === d.getElementById('k')], [2, true]);
    d.getElementById('k').innerHTML = '<li data-id="p" tabindex="0">p</li><li data-id="q" tabindex="0">q</li>';
    let refuse = null; done = () => new Promise((_ok, no) => { refuse = no; }); row('p').focus(); enter('p'); key(row('p'), 'Enter'); enter('p');
    const twice = marked(), hushed = w.console.error; w.console.error = () => {}; refuse(new Error('down'));
    check('lists: ... not a second time while the app is at it, and a drop that failed is spoken', [twice, got.length, await heard()], ['', 3, 'Not dropped']); w.console.error = hushed;
    let calls = got.length, open = null; done = () => new Promise((ok) => { open = ok; });
    if (real) {
      const into = at(bins[0]), pull = () => { point(row('p'), 'pointerdown', ...at(row('p'))); point(row('p'), 'pointermove', into[0], into[1] - 3); point(row('p'), 'pointermove', ...into); point(row('p'), 'pointerup', ...into); };
      pull(); pull(); check('lists: ... nor a second time by pointer', got.length - calls, 1); open(); await tick(20);
    }
    done = null; enter('p'); const chose = marked(); row('p').remove(); const free = new w.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }); d.body.dispatchEvent(free);
    check('lists: ... a row that is taken away meanwhile gives the keys back', [chose, free.defaultPrevented, marked()], ['1', false, '']);
    row('q').focus(); const told = row('q').getAttribute('aria-keyshortcuts'); kl.destroy(); check('lists: ... and destroy takes the key name away', [told, row('q').getAttribute('aria-keyshortcuts')], ['Alt+Enter', null]);
  }

  if (real) {
    /* One other item: the marker stands beside it in a row and lies under it in a column. */
    const ways = [['display:flex', '80px', 1], ['display:flex', '62%', 1], ['display:flex;flex-direction:column', '80px', 0], ['display:flex;flex-wrap:wrap', '100%', 0], ['display:grid;grid-template-columns:repeat(3,80px)', '80px', 1], ['display:grid', '80px', 0], ['display:grid;grid-auto-flow:column;grid-auto-columns:80px', '80px', 1], ['', '100%', 0], ['', '80px;display:inline-block', 1], ['', '100%;display:inline-block', 0], ['', '100%;float:left', 0], ['display:table-row', '80px;display:table-cell', 1], ['display:grid;grid-auto-flow:column;grid-template-rows:30px 30px;grid-auto-columns:80px', '80px', 0], ['writing-mode:vertical-rl', '80px', 1], ['writing-mode:vertical-rl;display:flex', '80px', 0]];
    await open(ways.map(([box, item], n) => '<div id="r' + n + '" style="width:300px;height:100px;' + box + '"><div data-id="a" style="box-sizing:border-box;height:30px;flex:none;width:' + item + '">a</div><div data-id="b" style="box-sizing:border-box;height:30px;flex:none;width:' + item + '">b</div></div>').join(''), ['layers', 'lists'], { height: 1300 });
    const drawn = [];
    for (let n = 0; n < ways.length; n++) {
      const host = d.getElementById('r' + n), rl = UI.sortable(host), a = host.children[0], b = host.children[1], from = at(a), r = b.getBoundingClientRect(), to = ways[n][2] ? [r.left < a.getBoundingClientRect().left ? r.left + 5 : Math.min(r.right - 5, 318), r.top + 15] : [r.left + 40, r.bottom - 3];
      point(a, 'pointerdown', ...from); point(a, 'pointermove', from[0] + 8, from[1] + 8); point(a, 'pointermove', ...to); await tick(60);
      const m = d.querySelector('[data-ui-marker]'), q = m && m.getBoundingClientRect(); drawn.push(q ? Number(q.height > q.width) : 'none'); point(a, 'pointercancel', ...to); rl.destroy();
    }
    check('lists: with one other item the marker follows how the list runs', drawn, ways.map((x) => x[2]));
    await open('<ul id="o" style="padding:0">' + ['a', 'b'].map((n) => '<li data-id="' + n + '" style="padding:4px"><a href="#" style="display:block;height:40px">' + n + '</a></li>').join('') + '</ul>', ['layers', 'lists']);
    const ol = UI.sortable(d.getElementById('o'), { handle: 'li' }), link = (n) => d.querySelector('[data-id="' + n + '"] a');
    drag(link('a'), at(link('a')), [at(link('b'))[0], at(link('b'))[1] + 14]); const pulled = ol.order(); link('a').focus(); key(link('a'), 'ArrowUp');
    check('lists: a row that is one whole link sorts by a handle that is the row, dragged and by the arrows', [pulled, ol.order()], [['b', 'a'], ['a', 'b']]);
    point(link('a'), 'pointerdown', ...at(link('a'))); point(link('b'), 'pointermove', at(link('b'))[0], at(link('b'))[1] + 14, { buttons: 0 }); point(link('b'), 'pointermove', at(link('b'))[0], at(link('b'))[1] + 15, { buttons: 0 }); const ghosts = d.querySelectorAll('[data-ui-held]').length; point(link('b'), 'pointerup', ...at(link('b')));
    check('lists: ... a button let go outside leaves nothing on the pointer', [ghosts, ol.order()], [0, ['a', 'b']]);
    const list = d.getElementById('o'); let caught = 0; list.setPointerCapture = () => { caught++; }; const mid = at(link('a'));
    point(link('a'), 'pointerdown', ...mid); const early = caught, own = new w.Event('dragstart', { bubbles: true, cancelable: true }); link('a').dispatchEvent(own); point(link('a'), 'pointermove', mid[0], mid[1] + 20); const later = caught; point(link('a'), 'pointerup', mid[0], mid[1] + 20);
    check('lists: ... a press on it stays a click until it moves, and the browser does not drag the link itself', [early, own.defaultPrevented, later], [0, true, 1]);
  }

  const inner = (n) => '<li data-id="' + n + '" tabindex="0" style="height:44px"><button type="button" class="grip">=</button><span>' + n + '</span><button type="button" class="act">do</button><input value="x"></li>';
  await open('<ul id="w" style="padding:0">' + ['a', 'b', 'c'].map(inner).join('') + '</ul><ul id="v" style="padding:0">' + ['d', 'e', 'f'].map(inner).join('') + '</ul>', ['layers', 'lists']);
  {
    const q = (x, sel) => d.querySelector('[data-id="' + x + '"]' + (sel ? ' ' + sel : ''));
    const wl = UI.sortable(d.getElementById('w'), { handle: 'li' }), vl = UI.sortable(d.getElementById('v'), { grip: '.grip' });
    key(q('a', 'input'), 'ArrowDown'); key(q('a', 'input'), 'ArrowDown', { altKey: true }); key(q('a', '.act'), 'ArrowDown');
    check('lists: a handle that is the row: fields keep their keys, buttons their arrows', wl.order(), ['a', 'b', 'c']);
    key(q('a', '.act'), 'ArrowDown', { altKey: true }); key(q('a'), 'ArrowDown');
    check('lists: ... Alt from a button, and the arrows on the row, move it', wl.order(), ['b', 'c', 'a']);
    key(q('d'), 'ArrowDown'); key(q('d', '.act'), 'ArrowDown'); key(q('d', '.grip'), 'ArrowDown');
    check('lists: a grip takes the arrows alone, the rest of the row does not', vl.order(), ['e', 'd', 'f']);
    if (real) {
      const pull = (from, onto) => drag(from, at(from), [at(onto)[0], at(onto)[1] + 14]);
      pull(q('b', '.act'), q('a')); pull(q('b', 'input'), q('a'));
      check('lists: a handle that is the row: a press on a button or a field does not drag', wl.order(), ['b', 'c', 'a']);
      pull(q('b', 'span'), q('a'));
      check('lists: ... on the rest of the row it does', wl.order(), ['c', 'a', 'b']);
      pull(q('e', '.act'), q('f')); pull(q('e', '.grip'), q('d')); pull(q('e', 'span'), q('f'));
      check('lists: with a grip the grip drags and so does the rest of the row, not its other buttons', vl.order(), ['d', 'f', 'e']);
    }
    wl.destroy(); vl.destroy();
  }

  /* ---- Picker ---- */
  await open('<div id="p"></div>', ['layers', 'menus', 'lists', 'picker']);
  let picked = [];
  const pk = UI.picker(d.getElementById('p'), { label: 'Cast', value: 'b', items: [{ id: 'a', name: 'Ann Lee' }, { id: 'b', name: 'Bo', badge: 3 }, { id: 'c', name: 'Cy', disabled: true }], onPick: (i) => picked.push(i.id) });
  check('picker: letters for a face, and always the same tint', [UI.picker.sums.letters('Ann Lee'), UI.picker.sums.letters('  '), UI.picker.sums.tone('a') === UI.picker.sums.tone('a')], ['AL', '?', true]);
  pk.next(1);
  check('picker: the next one, past what cannot be chosen', [pk.value, picked], ['a', ['a']]);
  pk.update('b', { badge: 9 });
  check('picker: one item changes', d.getElementById('p').textContent.includes('9'), true);
  pk.value = 'b'; check('picker: set from outside is not a choice of the person', [pk.value, picked.length], ['b', 1]);

  await open('<div style="height:240px"><div id="v"></div></div><div id="g" style="width:230px"></div><div id="o"></div>', ['layers', 'menus', 'lists', 'picker']);
  {
    const $ = (id) => d.getElementById(id), many = 'abcdefgh'.split('').map((id) => ({ id, name: 'Item ' + id }));
    const inRow = (host, sel) => [...$(host).querySelectorAll('.ui-picker__row > ' + (sel || '*'))];
    const ids = (host) => inRow(host, '.ui-picker__item').map((n) => n.dataset.id).join('');
    const inView = (host) => { const row = $(host).querySelector('.ui-picker__row').getBoundingClientRect(), r = $(host).querySelector('[aria-pressed="true"]').getBoundingClientRect(); return r.top >= row.top - 1 && r.bottom <= row.bottom + 1; };
    const v = UI.picker($('v'), { items: many, value: 'h', orientation: 'vertical' }); await tick(80);
    const vrow = $('v').querySelector('.ui-picker__row'), tops = inRow('v').map((n) => Math.round(n.getBoundingClientRect().top));
    if (real) check('picker: a column, with the chosen one in view', [new Set(tops).size, vrow.scrollTop > 0, inView('v'), $('v').getBoundingClientRect().height <= 241], [8, true, true, true]);
    v.value = 'a'; await tick(600); if (real) check('picker: ... and it follows the choice', inView('v'), true);
    v.orientation = 'grid'; await tick(40);
    check('picker: the same bar as a grid', [v.orientation, $('v').getAttribute('data-ui-orientation'), w.getComputedStyle(vrow).flexWrap], ['grid', 'grid', 'wrap']);
    if (real) {
      $('v').style.width = '230px'; await tick(50);
      const item = (id) => $('v').querySelector('[data-id="' + id + '"]'), all = inRow('v', '.ui-picker__item'), top = (n) => n.getBoundingClientRect().top;
      const below = all.find((n) => top(n) > top(all[0]) && Math.abs(n.getBoundingClientRect().left - all[0].getBoundingClientRect().left) < 2);
      item('a').focus(); key(item('a'), 'ArrowDown'); const went = d.activeElement === below; key(below, 'ArrowUp');
      check('picker: in a grid the arrows go a row down and up', [went, d.activeElement === item('a'), all.indexOf(below) > 1], [true, true, true]);
      $('v').style.width = '';
    }
    v.orientation = 'horizontal'; check('picker: ... and as a row again', [$('v').hasAttribute('data-ui-orientation'), w.getComputedStyle(vrow).flexDirection], [false, 'row']);

    const cast = [{ id: 'a', name: 'Ada', group: 'Home' }, { id: 'b', name: 'Bo', group: 'Work' }, { id: 'c', name: 'Cy', group: 'Home', className: 'mine', data: { kind: 'bot', id: 'no', 'two words': 1, deep: {} } }, { id: 'd', name: 'Di', group: 'Work' }];
    let drawn = 0, order = null;
    const g = UI.picker($('g'), { items: cast, value: 'a', orientation: 'grid', groups: true, order: true, search: true, onOrder: (x) => { order = x.join(''); },
      face: (item) => { if (item.id !== 'a') return null; drawn++; const n = d.createElement('b'); n.textContent = item.mark || 'x'; return n; },
      dot: (item) => { if (item.id !== 'b') return null; const n = d.createElement('em'); n.textContent = '!'; return n; } });
    await tick(40);
    check('picker: group headings in the bar, each group together', inRow('g').map((n) => n.matches('.ui-picker__group') ? n.textContent : n.dataset.id), ['Home', 'a', 'c', 'Work', 'b', 'd']);
    const head = $('g').querySelector('.ui-picker__group'), by = (id) => $('g').querySelector('[data-id="' + id + '"]');
    check('picker: an item says which group it is in', [by('a').getAttribute('aria-describedby') === head.id, head.id !== ''], [true, true]);
    if (real) check('picker: a heading takes a line of its own, and the items wrap under it', [by('a').getBoundingClientRect().top >= head.getBoundingClientRect().bottom - 1, by('b').getBoundingClientRect().top > by('a').getBoundingClientRect().bottom - 1], [true, true]);
    check('picker: a face of the app, and its own for the others', [by('a').querySelector('.ui-picker__face b').textContent, by('b').querySelector('.ui-picker__face').textContent], ['x', 'B']);
    check('picker: a state dot of the app', [by('b').querySelector('.ui-picker__dot em').textContent, $('g').querySelectorAll('.ui-picker__dot').length], ['!', 1]);
    check('picker: a class and data on an item, its id kept', [by('c').classList.contains('mine'), by('c').dataset.kind, by('c').dataset.id, by('c').hasAttribute('data-deep')], [true, 'bot', 'c', false]);
    const was = drawn; g.update('b', { badge: 1 }); const same = drawn - was; g.update('a', { mark: 'y' });
    check('picker: the app’s face is drawn again for the item that changed', [same, by('a').querySelector('.ui-picker__face b').textContent], [0, 'y']);
    key(by('c'), 'ArrowLeft', { altKey: true }); check('picker: moved within its group', [ids('g'), order], ['cabd', 'cabd']);
    key(by('a'), 'ArrowRight', { altKey: true }); check('picker: ... and stays in it', [ids('g'), inRow('g', '.ui-picker__group').map((n) => n.textContent).join()], ['cabd', 'Home,Work']);
    g.next(1); check('picker: the next one is the next one shown', g.value, 'b'); g.destroy();

    let added = 0; const list = ['a', 'b', 'c', 'd'].map((id) => ({ id, name: id, fixed: id === 'c' }));
    const o = UI.picker($('o'), { items: list, value: 'a', order: true, add: () => { added++; }, addTile: 'end', addLabel: 'New one', onOrder: (x) => { order = x.join(''); } });
    const item = (id) => $('o').querySelector('[data-id="' + id + '"]'), tile = () => $('o').querySelector('.ui-picker__tile');
    key(item('b'), 'ArrowRight', { altKey: true }); check('picker: an item that stays keeps its place when another passes', [ids('o'), order], ['adcb', 'adcb']);
    order = null; key(item('c'), 'ArrowLeft', { altKey: true }); check('picker: ... and is not moved itself', [ids('o'), order], ['adcb', null]);
    tile().click(); check('picker: the add tile is in the row, at the end, with its words', [inRow('o').pop() === tile(), tile().textContent, added, $('o').querySelector('.ui-picker__add')], [true, 'New one', 1, null]);
    check('picker: one stop for Tab, as before', inRow('o').map((n) => n.tabIndex), [0, -1, -1, -1, -1]);

    const row = $('o').querySelector('.ui-picker__row'), own = (text) => Object.assign(d.createElement('span'), { textContent: text });
    const first = own('<'), mid = own('|'), last = own('>'); row.prepend(first); item('d').after(mid); row.append(last);
    const look = () => [...row.children].map((n) => n.dataset.id || (n === tile() ? '+' : n.textContent)).join('');
    o.update('a', { badge: 2 }); o.update('d', { name: 'dd' }); check('picker: what the app put in the row stays where it was put', look(), '<ad|cb+>');
    o.items = list.concat({ id: 'e', name: 'e' }); check('picker: ... also when items come and the order changes', look().replace(/[^<>+a-e]/g, ''), '<abcde+>');
    o.items = list.slice(0, 2); check('picker: ... and go', look().replace(/[^<>+a-e]/g, ''), '<ab+>'); o.destroy();

    const s2 = UI.picker($('o'), { items: list, tab: 'each', add: () => {}, addTile: 'start' });
    check('picker: every item its own Tab stop, and the tile first', [$('o').querySelector('.ui-picker__row').hasAttribute('data-ui-roving'), inRow('o').map((n) => n.tabIndex), inRow('o')[0].matches('.ui-picker__tile')], [false, [0, 0, 0, 0, 0], true]);
    s2.destroy(); v.destroy();
  }

  /* ---- Files ---- */
  await open('<div id="z"><div id="t"></div><button data-ui-choose>add</button></div>', ['files']);
  const X = UI.dropZone.sums, file = (name, mime, size = 3) => new w.File(['x'.repeat(size)], name, { type: mime });
  check('files: the rules of accept', [X.accepts('image/*,.pdf', file('a.PNG', 'image/png')), X.accepts('image/*,.pdf', file('a.PDF', '')), X.accepts('.pdf', file('a.pdf.exe', '')), X.accepts('', file('a', ''))], [true, true, false, true]);
  check('files: what stays out, and why', X.sift([file('a.png', 'image/png'), file('b.txt', 'text/plain'), file('c.png', 'image/png', 50), file('d.png', 'image/png')], { accept: 'image/*', maxSize: 10, maxFiles: 1 }).refused.map((r) => r.why), ['type', 'size', 'count']);
  let tries = 0;
  const tray = UI.attachments(d.getElementById('t'), { send: async (f, { signal }) => { tries++; if (f.name === 'bad' && tries < 3) throw new Error('no'); if (f.name === 'slow') await new Promise((_ok, no) => signal.addEventListener('abort', () => { ran.push('stopped'); no(new Error('stopped')); })); return f.name + '!'; } });
  const zone = UI.dropZone(d.getElementById('z'), { onFiles: tray.add });
  const quiet = w.console.error; w.console.error = () => {};
  zone.take([file('good', ''), file('bad', '')]); await tick(50);
  check('files: sent, and one that failed can be sent again', [tray.items.map((i) => i.state), tray.items[0].result], [['done', 'failed'], 'good!']);
  ran = [];
  tray.add([file('slow', '')]); await tick(20);
  check('files: busy while one is on its way', tray.busy, true);
  tray.remove(tray.items[2].id); await tick(20);
  check('files: taking it off stops it', [ran, tray.items.length, tray.busy], [['stopped'], 2, false]);
  w.console.error = quiet;
  /* files: two targets, no element, the guard, the app's words */
  {
  await open('<div id="z" style="width:600px;height:200px"><span id="in">x</span></div><button id="b">choose</button><input type="file" id="f"><div id="p" contenteditable="true"></div><div id="t"></div>', ['files']);
  const dt = (...files) => { const x = new w.DataTransfer(); files.forEach((f) => x.items.add(f)); return x; };
  const fire = (on, what, data) => { const e = new w.DragEvent(what, { bubbles: true, cancelable: true, composed: true, dataTransfer: data }); on.dispatchEvent(e); return e.defaultPrevented; };
  const paste = (on, data) => { const e = new w.Event('paste', { bubbles: true, cancelable: true }); e.clipboardData = data; return on.dispatchEvent(e); };       // Firefox makes no paste event with files
  const got6 = [], refused6 = [];
  const z = d.getElementById('z');
  const dz = UI.dropZone(z, { paste: d.getElementById('p'), targets: [{ id: 'attach', label: 'Attach' }, { id: 'read', label: 'Read text', detail: 'from a picture', icon: 'file-text', accept: 'image/*' }], onFiles: (f, to) => got6.push([to, f[0].name]), onRefused: (l) => refused6.push(l[0].why) });
  const box = z.querySelector('.ui-drop__targets'), [a, b] = box.children;
  check('files: two targets, out of sight and of the screen reader until files come', [box.hidden, box.getAttribute('aria-hidden'), [a.textContent, b.textContent]], [true, 'true', ['Attach', 'Read textfrom a picture']]);
  check('files: ... with an icon and a second line', [a.querySelectorAll('svg, small').length, b.querySelectorAll('.ui-icon, svg').length > 0, b.querySelector('small').textContent], [0, true, 'from a picture']);
  const pic = () => dt(file('a.png', 'image/png'));
  fire(d.getElementById('in'), 'dragenter', pic()); fire(b, 'dragover', pic());
  const wide = [a, b].map((x) => x.getBoundingClientRect());
  check('files: ... then two areas side by side, the one under the pointer marked', [box.hidden, wide[0].width > 100, wide[1].left >= wide[0].right, a.hasAttribute('data-ui-over'), b.hasAttribute('data-ui-over')], [false, true, true, false, true]);
  fire(b, 'drop', pic());
  fire(a, 'dragenter', pic()); fire(a, 'drop', pic());
  fire(a, 'dragenter', pic()); const beside = pic(); fire(z, 'dragover', beside); fire(z, 'drop', pic()); const taken = got6.length;
  fire(a, 'dragenter', pic()); const heardEsc = key(d.body, 'Escape'), hid = box.hidden; fire(b, 'dragover', pic()); fire(b, 'drop', pic()); const after6 = got6.length; fire(b, 'dragenter', pic()); const anew = box.hidden; fire(b, 'dragleave', pic());
  check('files: ... beside the targets nothing is taken, and Escape calls it off until the next time', [taken, heardEsc, hid, after6, anew, box.hidden], [2, false, true, 2, false, true]);
  dz.take([file('c.png', 'image/png')]); paste(d.getElementById('p'), pic());
  check('files: ... a drop says where, anything else gives the first', [got6, box.hidden], [[['read', 'a.png'], ['attach', 'a.png'], ['attach', 'c.png'], ['attach', 'a.png']], true]);
  fire(b, 'drop', dt(file('n.txt', 'text/plain')));
  check('files: ... and a target takes only its own kinds', [refused6, got6.length], [['type'], 4]);
  dz.destroy();
  check('files: ... destroy takes the areas away', [z.querySelector('.ui-drop__targets'), z.hasAttribute('data-ui-targets')], [null, false]);
  const before = d.querySelectorAll('input[type=file]').length, one = [], other = [];
  const n1 = UI.dropZone(null, { paste: d.getElementById('p'), onFiles: (f) => one.push(f.length) }), n2 = UI.dropZone(null, { accept: '.pdf', onFiles: (f) => other.push(f.length) });
  paste(d.getElementById('p'), pic());
  let opened6 = 0; const made = d.querySelectorAll('input[type=file]')[before + 1]; made.addEventListener('click', (e) => { e.preventDefault(); opened6++; }); n2.choose();
  check('files: without an element: a paste, a chooser, side by side, and no drops', [n1 !== n2, one, other, opened6, made.accept, fire(d.body, 'dragover', pic())], [true, [1], [], 1, '.pdf', false]);
  n1.destroy(); n2.destroy(); paste(d.getElementById('p'), pic());
  check('files: ... destroy leaves nothing', [d.querySelectorAll('input[type=file]').length, one.length], [before, 1]);
  const undo = UI.dropGuard();
  const text = new w.DataTransfer(); text.setData('text/plain', 'words');
  const carried = pic();
  check('files: the guard stops a file that misses, not text, not a file field', [fire(d.body, 'dragover', pic()), fire(d.body, 'drop', pic()), fire(d.body, 'dragover', text), fire(d.getElementById('f'), 'drop', pic())], [true, true, false, false]);
  const own = d.getElementById('p'), took = (e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; };
  let kept = ''; own.addEventListener('dragover', took); d.addEventListener('dragover', (e) => { kept = e.defaultPrevented; });
  fire(own, 'dragover', carried);
  fire(d.getElementById('b'), 'dragstart', carried);
  check('files: ... nor what was taken, nor what is dragged within the page', [kept, fire(d.body, 'dragover', pic())], [true, false]);
  fire(d.getElementById('b'), 'dragend', carried);
  const no = (e) => e.preventDefault(); d.addEventListener('dragstart', no); fire(d.getElementById('b'), 'dragstart', carried); d.removeEventListener('dragstart', no);
  check('files: ... a drag that the app called off does not switch it off', fire(d.body, 'dragover', pic()), true);
  let effect = ''; const late = (e) => { effect = e.defaultPrevented; e.preventDefault(); }; w.addEventListener('dragover', late); fire(d.body, 'dragover', pic()); w.removeEventListener('dragover', late);
  check('files: ... and a handler added later comes first', effect, false);
  undo();
  check('files: ... and is undone', fire(d.body, 'dragover', pic()), false);
  const address = () => { const x = new w.DataTransfer(); x.setData('text/uri-list', 'https://example.org/'); return x; }, over6 = (on) => fire(on, 'drop', address());
  const plain6 = UI.dropGuard(), passes = over6(z); plain6(); const some = UI.dropGuard({ links: '#z' }), onZone = [over6(d.getElementById('in')), over6(d.getElementById('b')), over6(d.getElementById('p'))]; some(); const all6 = UI.dropGuard({ links: true }), page6 = [over6(d.getElementById('b')), over6(d.getElementById('p'))]; all6();
  check('files: the guard stops a link where it is told to, and leaves it to a field', [passes, onZone, page6, over6(z)], [false, [true, false, false], [true, false], false]);
  const make = w.URL.createObjectURL; let urls = 0; w.URL.createObjectURL = (x) => { urls++; return make.call(w.URL, x); };
  const hush6 = w.console.error; w.console.error = () => {};
  const own6 = UI.attachments(d.getElementById('t'), { thumbs: false, failed: (e, f) => e.message + ' for ' + f.name, retry: 'Once more', send: async () => { throw new Error('No room'); } });
  own6.add([file('a.png', 'image/png')]); await tick(40); w.console.error = hush6; w.URL.createObjectURL = make;
  const chip = d.querySelector('#t .ui-attachment'), again = chip.querySelector('.ui-btn');
  check('files: no small picture, and the app says what went wrong and how to go on', [urls, !!chip.querySelector('img'), chip.querySelector('.ui-tray__note').textContent, again.textContent, again.getAttribute('aria-label'), again.hidden], [0, false, 'No room for a.png', 'Once more', 'Once more: a.png', false]);
  }

  /* ---- Live ---- */
  await open('<div id="l" style="height:200px"></div><div id="j"></div>', ['live']);
  const V = UI.connection.sums;
  check('live: longer and longer, and never all pages at once', [V.pause(0, 0), V.pause(0, 1), V.pause(3, 0.5), V.pause(30, 0.5)], [800, 1200, 8000, 30000]);
  check('live: the level is in the words', ['Traceback (most recent', 'WARNING: low', 'debug x', 'terror is no error?'.slice(0, 6), 'ok'].map(V.levelOf), ['error', 'warning', 'debug', 'info', 'info']);
  const log = UI.logView(d.getElementById('l'), { max: 3 });
  log.add('\u001b[31mred\u001b[0m\n<b>two</b>\n'); log.add(['three', { text: 'four', level: 'error' }]); log.flush();
  check('live: no colour codes, no markup, only the last lines', [log.text(), !!d.querySelector('#l b')], ['<b>two</b>\nthree\nfour', false]);
  let stopped = [];
  const jobs = UI.jobs(d.getElementById('j'), { onCancel: (id) => stopped.push(id), onRetry: (id) => stopped.push('again ' + id) });
  jobs.set('a', { label: 'Model', value: 0.5 });
  const act = () => d.querySelector('#j button');
  act().click(); jobs.set('a', { state: 'failed', detail: 'no room' }); act().click(); jobs.set('a', { state: 'done' }); act().click();
  check('live: a job is stopped, tried again, and put away', [stopped, d.querySelectorAll('#j progress').length], [['a', 'again a'], 0]);
  /* jobs: paused, unknown, and the app's own buttons */
  const did = [];
  const more = UI.jobs(d.getElementById('j'), { onCancel: (id) => did.push('cancel ' + id), actions: (id, job) => (job.state === 'paused' ? [{ id: 'resume', label: 'Resume' }] : [{ id: 'pause', label: 'Pause' }, { id: 'drop', label: 'Drop', icon: 'x', danger: true }]), onAction: (action, id, job) => did.push([action, id, job.label].join(' ')) });
  const value = (n) => d.querySelectorAll('#j .ui-progress-row__value')[n].textContent;
  const mine = () => [...d.querySelectorAll('#j .ui-progress-row__actions button')];
  more.set('p', { label: 'Copy', value: 0.25 });
  const first = mine()[0]; first.focus(); more.set('p', { value: 0.5 });
  check('live: progress leaves the buttons and the focus', [mine()[0] === first, d.activeElement === first, mine().map((b) => b.getAttribute('aria-label'))], [true, true, ['Pause: Copy', 'Drop: Copy']]);
  first.click(); more.set('p', { state: 'paused' });
  check('live: paused keeps the bar, says so and is not busy', [value(0), d.querySelector('#j progress').value, d.querySelector('#j progress').hidden, d.querySelector('#j .ui-progress-row').getAttribute('aria-busy'), more.running], ['Paused', 0.5, false, 'false', 0]);
  check('live: ... a changed list is drawn again and the focus goes to the button in its place, not to Cancel', [mine().map((b) => b.textContent), d.activeElement === mine()[0], did], [['Resume'], true, ['pause p Copy']]);
  more.set('q', { label: 'Later', state: 'queued' }); check('live: a state of the app keeps its word for CSS and says that it is not known', [value(1), d.querySelectorAll('#j .ui-progress-row')[1].dataset.state], ['Unknown', 'queued']); more.remove('q');
  more.set('q', { label: 'Scan', state: 'lost' });
  more.clear();
  check('live: a state nobody knows is not done, and clear() leaves it and a paused job', [value(1), d.querySelectorAll('#j .ui-progress-row').length, more.get('q').state], ['Unknown', 2, 'lost']);
  d.querySelector('#j .ui-progress-row__cancel').click();
  check('live: a paused job is cancelled, not put away', [did[1], !!more.get('p')], ['cancel p', true]);
  let n = 0;
  check('live: tried until it works', [await UI.retry(async () => { if (++n < 3) throw new Error('x'); return n; }, { pause: () => 1 }), await UI.retry(() => Promise.reject(new Error('gone')), { when: () => false }).catch((e) => e.message)], [3, 'gone']);
  let states = [], good = false;
  const link = UI.connection({ after: 10, connect: async () => good, onState: (s) => states.push(s) });
  link.lost(); link.lost(); await tick(40);
  check('live: a lost connection shows after a moment', [link.state, !!d.querySelector('.ui-link')], ['lost', true]);
  good = true; link.now(); await tick(20);
  check('live: back, the banner goes', [link.state, !!d.querySelector('.ui-link'), states], ['up', false, ['lost', 'up']]);
  link.destroy();

  /* ---- Waits ---- */
  {
  await open('<div id="w"></div>', ['waits']);
  const wh = d.getElementById('w'), P = UI.wait.sums, limits = { after: 1000, long: 10000, stall: 60000 };
  check('waits: nothing, then the picture, then the time, then stalled', [P.phase(500, 500, limits), P.phase(2000, 2000, limits), P.phase(12000, 3000, limits), P.phase(90000, 61000, limits), P.phase(90000, 9000, limits)], ['quiet', 'short', 'long', 'stalled', 'long']);
  check('waits: the time as people write it', [P.clock(9400), P.clock(75000), P.clock(3725000)], ['0:09', '1:15', '1:02:05']);
  let left = 0, w1 = UI.wait(wh, { state: 'thinking', after: 20, onCancel: () => { left++; } });
  check('waits: quiet at first, and the place is busy', [w1.phase, wh.textContent.includes('Thinking'), wh.getAttribute('aria-busy')], ['quiet', false, 'true']);
  await tick(40); w1.set({ state: 'queued', position: 3 });
  check('waits: says what is going on', [w1.phase, wh.querySelector('.ui-wait__text').textContent, wh.querySelectorAll('.ui-wait__mark i').length, wh.querySelector('.ui-wait__acts').hidden], ['short', 'Waiting in line, place 3', 4, true]);
  w1.set({ state: 'loading', value: 0.42 });
  check('waits: a part that is known', [wh.querySelector('.ui-wait__time').textContent, wh.querySelector('progress').value, wh.querySelector('progress').hidden], ['42%', 0.42, false]);
  w1.set({ state: 'model' });
  check('waits: a new state does not keep the old part', [wh.querySelector('progress').hidden, wh.querySelector('.ui-wait__time').textContent], [true, '']);
  const came = d.createElement('p'); w1.done(came);
  check('waits: what came takes its place', [wh.children.length, wh.firstChild === came, wh.hasAttribute('aria-busy')], [1, true, false]);
  w1 = UI.wait(wh, { after: 0, long: 1, stall: 30, onCancel: () => { left++; }, onRetry: () => { left += 10; } });
  await tick(1100);
  check('waits: stalled offers a way out', [w1.phase, [...wh.querySelectorAll('.ui-wait button')].filter((b) => !b.hidden).map((b) => b.textContent)], ['stalled', ['Retry', 'Cancel']]);
  wh.querySelector('.ui-wait button').click();
  check('waits: trying again starts the time over', [left, w1.waited < 500, w1.phase !== 'stalled'], [10, true, true]);
  [...wh.querySelectorAll('.ui-wait button')].pop().click();
  check('waits: cancel puts it away', [left, !!wh.querySelector('.ui-wait')], [11, false]);
  let goes = 0; const got = UI.waiting(wh, () => (++goes < 2 ? Promise.reject(new Error('no')) : 'fine'), { after: 0 });
  await tick(20); check('waits: failed says so', wh.querySelector('.ui-wait__text').textContent, 'That did not work.');
  wh.querySelector('.ui-wait button').click();
  check('waits: a request tried again resolves', [await got, goes, !!wh.querySelector('.ui-wait')], ['fine', 2, false]);
  let gone = false; const cut = UI.waiting(wh, ({ signal }) => new Promise((ok, no) => signal.addEventListener('abort', () => { gone = true; no(new Error('stopped')); })), { after: 0, cancel: true, onCancel: () => { left++; } }).catch((e) => e.message);
  await tick(5); [...wh.querySelectorAll('.ui-wait button')].pop().click();
  check('waits: cancel stops the request', [await cut, gone && left === 12, !!wh.querySelector('.ui-wait')], ['stopped', true, false]);

  let runs = 0; const hung = UI.waiting(wh, () => (++runs < 2 ? new Promise(() => {}) : 'second'), { after: 0, stall: 20 }); await tick(1100); wh.querySelector('.ui-wait button').click();
  check('waits: one that hangs can be tried again', [await hung, runs], ['second', 2]);
  w1 = UI.wait(wh, { after: 0, state: 'tool', label: 'Reading notes.txt' }); w1.set({ state: 'thinking' });
  check('waits: a new state brings its own words', wh.querySelector('.ui-wait__text').textContent, 'Thinking'); w1.destroy();
  }
  /* ---- Chat ---- */
  {
  await open('<div id="c"></div><div id="m"></div><textarea id="t"></textarea>', ['waits', 'chat']);
  const mh = d.getElementById('m'), md = (text, more, o) => { mh.replaceChildren(); UI.markdown(mh, o).set(text, more); return mh.innerHTML.replace(/ (target|rel|class)="[^"]*"/g, ''); };
  check('chat: words', md('**bold** and *it* and `a*b` ~~no~~ snake_case_name 2 * 3 * 4'), '<p><strong>bold</strong> and <em>it</em> and <code>a*b</code> <del>no</del> snake_case_name 2 * 3 * 4</p>');
  check('chat: half a reply shows no marks', [md('so **bo', true), md('see [the man', true), md('see [the man](https://ex', true), md('run `ls -', true), md('a **', true)], ['<p>so <strong>bo</strong></p>', '<p>see the man</p>', '<p>see the man</p>', '<p>run <code>ls -</code></p>', '<p>a </p>']);
  check('chat: HTML from a model stays text', [md('<img src=x onerror=alert(1)> <b>x</b>'), mh.querySelector('img, b')], ['<p>&lt;img src=x onerror=alert(1)&gt; &lt;b&gt;x&lt;/b&gt;</p>', null]);
  check('chat: only web and mail links', [md('[a](javascript:alert(1)) [b](https://e.org/x_(y)) [c](java\tscript:x) [d](data:text/html,x) [e](//evil.example)'), [...mh.querySelectorAll('a')].map((a) => a.getAttribute('href'))], ['<p>a <a href="https://e.org/x_(y)">b</a> [c](java\tscript:x) d e</p>', ['https://e.org/x_(y)']]);
  check('chat: a picture is a link until pictures are wanted', [md('![cat](https://e.org/c.png)'), md('![cat](https://e.org/c.png)', false, { images: true }).includes('<img src="https://e.org/c.png" alt="cat"')], ['<p><a href="https://e.org/c.png">cat</a></p>', true]);
  check('chat: an address by itself', md('see https://e.org/a. (https://e.org/b)'), '<p>see <a href="https://e.org/a">https://e.org/a</a>. (<a href="https://e.org/b">https://e.org/b</a>)</p>');
  check('chat: lists in lists', md('- one\n  - deep\n- two\n\n3. three\n4. four'), '<ul><li>one<ul><li>deep</li></ul></li><li>two</li></ul><ol start="3"><li>three</li><li>four</li></ol>');
  check('chat: code in a list', [md('1. do\n   ```sh\n   ls\n   ```\n2. done'), mh.querySelector('li pre code').textContent, mh.querySelectorAll('ol > li').length].slice(1), ['ls', 2]);
  md('| a | b |\n|---|--:|\n| 1 | x \\| y |\n| 2 |', false);
  check('chat: a table', [[...mh.querySelectorAll('td')].map((c) => c.textContent), mh.querySelectorAll('td')[1].style.textAlign], [['1', 'x | y', '2', ''], 'end']);
  md('```js\nlet a = "<b>";\n\n# no heading', true);
  check('chat: a code block with no end yet', [mh.querySelector('code').textContent, mh.querySelectorAll('h1').length], ['let a = "<b>";\n\n# no heading', 0]);
  check('chat: marks inside marks', [md('**a *b***'), md('*a **b***'), md('[https://good.example](https://other.example)'), md('The year was\n1984. It was')], ['<p><strong>a <em>b</em></strong></p>', '<p><em>a <strong>b</strong></em></p>', '<p><a href="https://other.example">https://good.example</a></p>', '<p>The year was\n1984. It was</p>']);
  check('chat: a heading without its closing marks', [md('## Two ##'), md('# C#'), md('# ')], ['<h2>Two</h2>', '<h1>C#</h1>', '<h1></h1>']);
  const deep = '>'.repeat(400) + ' x', slow = Date.now(); md(deep); md('*'.repeat(3000) + 'a'); md('['.repeat(3000)); md('**a '.repeat(2000)); md('`a'.repeat(3000)); md('# a' + ' '.repeat(9000) + 'b'); md('*a '.repeat(20000)); md('**a _a [a ~~a '.repeat(5000)); md('a|b\n' + ' '.repeat(90000) + 'x'); md('['.repeat(9000) + 'a' + '](http://a)'.repeat(9000)); md('x|'.repeat(600) + '\n' + '-|'.repeat(600) + '\n' + ('x|'.repeat(600) + '\n').repeat(100));
  check('chat: odd text does not hang the page', Date.now() - slow < 4000, true);
  const grow = UI.markdown(mh); mh.replaceChildren(); grow.set('First.\n\nSec', true); const first = mh.firstChild; grow.set('First.\n\nSecond.\n\nThird', true); grow.set('First.\n\nSecond.\n\nThird.');
  check('chat: only what changed is drawn again', [mh.firstChild === first, [...mh.children].map((c) => c.textContent)], [true, ['First.', 'Second.', 'Third.']]);

  const did = [], ch = d.getElementById('c');
  const chat = UI.chat(ch, { onRegenerate: (r) => did.push('again ' + r.id), onEdit: (q, text) => { did.push(text); chat.cut(q); }, onAllow: (r, id, yes) => did.push([id, yes]), onBusy: (b) => did.push(b) });
  const q = chat.add({ role: 'user', text: 'Hi' }), r = chat.add().wait('thinking');
  check('chat: waiting before the first word', [!!r.el.querySelector('.ui-wait'), r.open, r.el.getAttribute('aria-busy')], [true, true, 'true']);
  r.think('Let me see'); check('chat: thinking shows', [r.el.querySelector('summary').textContent, !!r.el.querySelector('.ui-wait')], ['Thinking', false]);
  r.step({ id: 't', label: 'Read', state: 'ask', detail: { a: 1 } });
  [...r.el.querySelectorAll('.ui-chat__step button')].pop().click();
  check('chat: a tool is allowed once', [did.at(-1), r.el.querySelectorAll('.ui-chat__step button').length, r.el.querySelector('.ui-chat__state').textContent], [['t', true], 0, 'running']);
  r.append('Hel'); r.append('lo **you'); await tick(40);
  check('chat: grows, still busy, no buttons yet', [r.el.querySelector('.ui-chat__body').innerHTML, r.el.getAttribute('aria-busy'), r.el.querySelector('.ui-chat__foot').hidden], ['<p>Hello <strong>you</strong></p>', 'true', true]);
  r.append('**'); r.done({ tokens: 100, seconds: 4, context: [900, 1000] });
  check('chat: done, with its numbers', [r.open, r.el.hasAttribute('aria-busy'), r.el.querySelector('.ui-chat__meta').textContent, r.el.querySelector('.ui-chat__room').hasAttribute('data-ui-full'), did.filter((x) => typeof x === 'boolean')], [false, false, '25 tokens/s900 of 1,000 used', true, [true, false]]);
  r.el.querySelector('[aria-label="Answer again"]').click(); r.again().append('Other'); r.done();
  check('chat: a second version', [did.at(-3), r.versions.length, r.text, r.el.querySelector('.ui-chat__versions span').textContent, !!r.el.querySelector('.ui-chat__think')], ['again ' + r.id, 2, 'Other', '2 of 2', false]);
  r.el.querySelector('[aria-label="Earlier version"]').click();
  check('chat: back to the first, with its thoughts and tools', [r.text, !!r.el.querySelector('.ui-chat__think'), r.el.querySelectorAll('.ui-chat__step').length], ['Hello **you**', true, 1]);
  q.edit(); q.el.querySelector('textarea').value = 'Hi there'; [...q.el.querySelectorAll('.ui-chat__edit button')].pop().click();
  check('chat: a changed question', [did.at(-1), q.text, chat.messages.length, ch.querySelectorAll('article').length], ['Hi there', 'Hi there', 1, 1]);
  const g1 = chat.add({ versions: ['a', 'b'], meta: { model: 'Zed' } }), g2 = chat.add({ role: 'user', text: 'one\ntwo' }), g3 = chat.add(), was = did.length; g3.append('x'); g1.remove(); g1.remove(); g3.remove();
  check('chat: taken away once, and a stopped reply says so', [chat.messages.length, g1.el.textContent.includes('Zed'), g2.el.querySelectorAll('.ui-chat__body br').length, did.slice(was)], [2, true, 1, [true, false]]); g2.remove();
  const f1 = chat.add(); let tries = 0; f1.wait().fail('No answer', () => { tries++; }); f1.el.querySelector('.ui-chat__error button').click();
  check('chat: failed, tried again', [tries, f1.open, !!f1.el.querySelector('.ui-chat__error')], [1, false, false]);
  const ta = d.getElementById('t'); let dr = UI.draft(ta, 'x'); ta.value = 'half a tho'; dr.save(); dr.destroy(); ta.value = '';
  dr = UI.draft(ta, 'x'); const back = ta.value; dr.clear();
  check('chat: what was typed is kept until it is sent', [back, dr.kept], ['half a tho', false]);
  if (real) {
    ch.style.height = '240px'; const v = chat.el, atEnd = () => v.scrollHeight - v.scrollTop - v.clientHeight < 3, para = 'One line of text.\n\n';
    const long = chat.add(); for (let i = 0; i < 30; i++) long.append(para); await tick(120);
    check('chat: stays at the end while a reply grows', [v.scrollHeight > 500, atEnd(), ch.querySelector('.ui-jump').hidden], [true, true, true]);
    v.scrollTop -= 300; await tick(60); const where = v.scrollTop; for (let i = 0; i < 10; i++) long.append(para); await tick(120); chat.add({ role: 'note', text: 'new' }); await tick(60);
    check('chat: lets go when someone scrolls up, and counts what is new', [Math.abs(v.scrollTop - where) < 3, ch.querySelector('.ui-jump').hidden, ch.querySelector('.ui-jump .ui-count').textContent], [true, false, '1']);
    ch.querySelector('.ui-jump').click(); await tick(900); long.append(para); await tick(120);
    check('chat: back at the end, following again', [atEnd(), chat.end.following, ch.querySelector('.ui-jump').hidden], [true, true, true]);
    ch.style.height = '';
    // WebKit can put a box that has only just begun to scroll back where it was, over the jump to the end. No person did that.
    const box = d.body.appendChild(d.createElement('div')), tail = () => box.scrollHeight - box.scrollTop - box.clientHeight < 3;
    box.style.cssText = 'height:100px;overflow:auto'; box.innerHTML = '<div style="height:80px"></div>';
    const fe = UI.followEnd(box, { jump: false }); await tick(60);
    box.firstChild.style.height = '900px'; fe.grew(); box.scrollTop = 0; await tick(60);
    check('chat: a jump to the end that the browser undoes is made again', [fe.following, tail()], [true, true]);
    await tick(200); box.scrollTop = 0; await tick(60);
    check('chat: ... and going up later still lets go', [fe.following, box.scrollTop], [false, 0]); fe.destroy(); box.remove();
  }
  {
    const h = d.getElementById('m'), heard = [], wt = UI.wait(h, { state: 'thinking', after: 30 }); let ends = 0; const quiet = w.console.error; w.console.error = () => {};
    wt.on('state', () => { throw new Error('a bad listener'); }); const off = wt.on('state', (e) => heard.push(e.state + ' ' + e.phase)); wt.on('end', () => ends++);
    await tick(80); wt.set({ state: 'tool' }); wt.set({ detail: 'x' }); wt.fail(); wt.set({ state: 'drafting' }); off(); wt.set({ state: 'saving' }); wt.done(); wt.destroy();
    check('waits: told of each change of state or phase, and once of the end', [heard, ends], [['thinking short', 'tool short', 'tool failed', 'drafting short'], 1]);
    let gone = false; const own = UI.wait(h, { state: 'loading', cancel: true, onCancel: () => {} }); own.on('end', () => { gone = true; }); own.el.querySelector('.ui-btn--ghost').click(); check('waits: its own Cancel ends it', gone, true); w.console.error = quiet;
    const msg = chat.add(), none = msg.waiting; msg.wait('tool'); const is = msg.waiting && msg.waiting.state; msg.append('a'); check('chat: a message tells its waiting line', [none, is, msg.waiting], [null, 'tool', null]); msg.remove();
  }
  chat.destroy(); check('chat: leaves nothing behind', [ch.children.length, ch.className], [0, '']);
  }

  /* ---- Forms ---- */
  await open('<form id="f"><fieldset data-step="One"><input id="u" name="u" required></fieldset><fieldset data-step="Two" data-key="two"><input name="v" value="2"></fieldset><fieldset data-step="Three"><input id="k" type="password" name="k" value="s3cret" data-ui-secret data-copy></fieldset></form>', ['forms']);
  let sent = null, may = false;
  const st = UI.steps(d.getElementById('f'), { check: async (s) => s !== 'two' || may, onFinish: (data) => { sent = Object.fromEntries(data); } });
  await st.next(); check('forms: an empty field keeps the step', st.step, 0);
  d.getElementById('u').value = 'jo'; await st.next(); await st.next();
  check('forms: so does the app\'s own check', st.step, 1);
  may = true; await st.next();
  const eye = d.querySelector('.ui-secret__eye'), k = d.getElementById('k');
  eye.click(); const looked = k.type; eye.click();
  check('forms: a secret is looked at and hidden', [looked, k.type], ['text', 'password']);
  eye.click(); d.getElementById('f').dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true })); await tick(30);
  check('forms: at the end everything is handed over, the secret hidden again', [sent, k.type], [{ u: 'jo', v: '2', k: 's3cret' }, 'password']);
  st.destroy(); check('forms: taken off, every step shows', [...d.querySelectorAll('fieldset')].some((s) => s.hidden), false);
  if (real) {
    /* A floating label over the field, as Quasar draws it: it ends before the buttons, also in Arabic. */
    const box = (dir, copy, name) => `<div class="${name}" dir="${dir}" style="width:280px"><div style="position:relative;padding-top:20px"><input class="q-field__native" type="password" data-ui-secret ${copy ? 'data-copy' : ''} style="width:100%;min-width:0"><div class="q-field__label" style="position:absolute;top:18px;inset-inline-start:0">The key for the service that draws pictures, which you find on your account page there</div></div></div>`;
    const kinds = []; ['ltr', 'rtl'].forEach((dir) => [0, 1].forEach((copy) => ['q-field', 'q-field q-field--float'].forEach((name) => kinds.push([dir, copy, name]))));
    const quasar = '<style>.q-field__label { max-width: 100%; transform-origin: left top; } [dir=rtl] .q-field__label { transform-origin: right top; } .q-field--float .q-field__label { max-width: 133%; transform: translateY(-40%) scale(.75); }</style>';
    await open(quasar + kinds.map((x) => box(...x)).join(''), ['forms'], { width: 320 });
    const ends = [...d.querySelectorAll('.q-field')].map((f) => { const l = f.querySelector('.q-field__label').getBoundingClientRect(), e = f.querySelector('.ui-secret__eye').getBoundingClientRect(); return f.dir === 'rtl' ? l.left - e.right : e.left - l.right; });
    check('forms: the buttons of a secret never cover a long floating label', ends.filter((n) => n < 0 || n > 12), []);
  }
  /* steps: jump */
  await open('<form id="f"><fieldset data-step="One"><input name="a" value="1"></fieldset><fieldset data-step="Two"><input id="u" name="u" required></fieldset><fieldset data-step="Three"><input name="v"></fieldset><fieldset data-step="Four"><input name="x"></fieldset></form>', ['forms']);
  const asked4 = []; let stops = '';
  const js = UI.steps(d.getElementById('f'), { jump: true, check: (s) => { asked4.push(s); return s !== stops; } });
  const dot = () => [...d.querySelectorAll('.ui-steps__list button')];
  check('forms: jump: real buttons, the current one said, the unseen ones off', [dot().map((b) => [b.type, b.disabled]), dot()[0].getAttribute('aria-current'), dot().map((b) => b.getAttribute('aria-label'))], [[['button', false], ['button', true], ['button', true], ['button', true]], 'step', ['One', 'Two', 'Three', 'Four']]);
  d.getElementById('u').value = 'jo'; await js.next(); await js.next(); await js.next();
  dot()[0].click(); await tick(20);
  check('forms: jump: back, and the steps seen stay open', [js.step, dot().map((b) => b.disabled)], [0, [false, false, false, false]]);
  asked4.length = 0; d.getElementById('u').value = ''; dot()[3].click(); await tick(30);
  check('forms: jump: forward stays at the first step with a fault and shows it', [js.step, asked4, d.activeElement === d.getElementById('u')], [1, ['One'], true]);
  d.getElementById('u').value = 'jo'; stops = 'Three'; asked4.length = 0; dot()[3].click(); await tick(30);
  check('forms: jump: ... or where the app says no', [js.step, asked4, d.querySelectorAll('fieldset')[2].hidden], [2, ['Two', 'Three'], false]);
  stops = ''; dot()[3].click(); await tick(30);
  check('forms: jump: ... and arrives when all pass', [js.step, dot()[0].getAttribute('aria-label')], [3, 'One, Done']);
  await open('<form id="f"><fieldset data-step="One"><input name="a"></fieldset><fieldset data-step="Two"><input name="b" required></fieldset><fieldset data-step="Three"><input name="c"></fieldset></form>', ['forms']);
  const ja = UI.steps(d.getElementById('f'), { jump: 'all' }), every = [...d.querySelectorAll('.ui-steps__jump')].map((b) => b.disabled); d.querySelectorAll('.ui-steps__jump')[2].click(); await tick(30); const held5 = ja.step;
  d.querySelector('[name=b]').value = 'x'; d.querySelectorAll('.ui-steps__jump')[2].click(); await tick(30); check('forms: jump all: every step is open from the start, and the checks still run', [every, held5, ja.step], [[false, false, false], 1, 2]);
  js.destroy();

  /* ---- Board ---- */
  await open('<div id="h" style="height:500px"></div>', ['layers', 'menus', 'board'], { width: 900 });
  const B = UI.board.sums;
  check('board: a free place', [B.free([{ x: 0, y: 0, w: 100, h: 100 }], 100, 100, 400, 10), B.free([], 50, 50, 400, 10)], [{ x: 100, y: 0 }, { x: 0, y: 0 }]);
  check('board: edges that nearly meet', [B.align([98, 148, 198], [100, 300], 6), B.align([50], [100], 6)], [{ d: 2, at: 100 }, null]);
  let kinds = [];
  const bo = UI.board(d.getElementById('h'), { width: 800, narrow: 0, snap: false, types: { note: { label: 'Note', width: 100, height: 80, minWidth: 40, minHeight: 40, data: () => ({ text: '' }), render: (i) => { const p = d.createElement('p'); p.textContent = i.id; return p; } } }, items: [{ id: 'a', type: 'note', x: 0, y: 0, w: 100, h: 80, title: 'A' }, { id: 'b', type: 'note', x: 200, y: 0, w: 100, h: 80, title: 'B' }], onChange: (_i, c) => kinds.push(c.kind) });
  const it = (id) => bo.items.find((i) => i.id === id), el = (id) => d.querySelector('#h [data-id="' + id + '"]');
  bo.select(['a']); el('a').focus(); key(el('a'), 'ArrowRight'); key(el('a'), 'ArrowRight', { shiftKey: true });
  check('board: arrows move, with Shift they resize', [it('a').x, it('a').w], [8, 108]);
  const fresh = bo.add('note'); check('board: a new one covers nothing', [bo.items.length, bo.items.filter((i) => i.id !== fresh).some((i) => B.touching(i, it(fresh)))], [3, false]);
  bo.undo(); bo.undo(); check('board: undo', [bo.items.length, it('a').x, it('a').w], [2, 8, 100]);
  bo.redo(); check('board: redo', it('a').w, 108);
  {
    const pressOn = (id, more) => { const e = el(id); e.dispatchEvent(new w.PointerEvent('pointerdown', Object.assign({ bubbles: true, pointerId: 1, pointerType: 'mouse', button: 0 }, more))); e.focus(); e.dispatchEvent(new w.PointerEvent('pointerup', { bubbles: true, pointerId: 1, pointerType: 'mouse' })); e.dispatchEvent(new w.MouseEvent('click', Object.assign({ bubbles: true, detail: 1 }, more))); };
    pressOn('a'); pressOn('b', { shiftKey: true });
    check('board: Shift and a click choose several', bo.selected.slice().sort(), ['a', 'b']);
  }
  bo.select(['a']); bo.lock(); key(el('a'), 'ArrowRight'); check('board: a locked one stays', it('a').x, 8);
  if (real) {
    const b = el('b'), [x, y] = at(b);
    drag(b, [x, y], [x + 80, y + 40]);
    check('board: dragged', [it('b').x, it('b').y], [280, 40]);
    const [x2, y2] = at(el('b'));
    drag(el('b'), [x2, y2], [x2 + 160, y2], { ctrlKey: true });
    check('board: Ctrl and a drag copies', [bo.items.length, it('b').x], [3, 280]);
  }

  /* ---- What real apps ran into ---- */
  await open('<button id="b" type="button">Menu</button><div id="t"></div><div id="z"></div><ul id="l"><li>one <button type="button">Go</button></li><li>two</li></ul>', ['layers', 'menus', 'files'], { width: 900 });
  UI.menu([{ label: 'New', badge: 3 }], { at: d.getElementById('b') });
  d.dispatchEvent(new w.Event('scroll'));
  check('menu: a scroll that leaves the button where it is leaves the menu', [!!d.querySelector('.ui-menu__item'), d.querySelector('.ui-menu__badge').textContent], [true, '3']);
  if (real) {
    /* It goes along with its button: the frame gets another size, the page lays itself out late, something above grows, a box scrolls. */
    const go = d.createElement('div'); go.innerHTML = '<div id="grow" style="height:100px"></div><div id="roll" style="height:120px;overflow:auto"><div style="height:60px"></div><button id="mb" type="button">Message</button><div style="height:600px"></div></div>'; d.body.append(go);
    const mb = d.getElementById('mb'), frame = w.frameElement, off = () => { const m = d.querySelector('.ui-menu--made'); if (!m) return 'closed'; const p = m.getBoundingClientRect(), b = mb.getBoundingClientRect(); return Math.round(Math.min(Math.abs(p.top - b.bottom - 6), Math.abs(b.top - p.bottom - 6)) + Math.abs(p.left - b.left)); };
    const settled = () => tick(400), seen3 = [], was = frame.style.width;
    d.body.style.cssText = 'max-width:none;display:flow-root'; go.style.marginLeft = '30vw'; await settled();
    UI.menu([{ label: 'One' }, { label: 'Two' }], { at: mb }); await settled(); seen3.push(off());
    frame.style.width = '600px'; await settled(); seen3.push(off());
    setTimeout(() => { d.getElementById('grow').style.height = '10px'; }, 50); await settled(); seen3.push(off());
    d.getElementById('roll').scrollTop = 25; await settled(); seen3.push(off());
    if (w.visualViewport) { go.style.marginLeft = '20px'; w.visualViewport.dispatchEvent(new w.Event('resize')); seen3.push(off()); }
    check('menu: stays by its button when that moves', seen3, seen3.map(() => 0));
    d.getElementById('roll').scrollTop = 300; await settled(); check('menu: goes when its button is scrolled out of sight', off(), 'closed');
    d.getElementById('roll').scrollTop = 0; await settled(); UI.menu([{ label: 'One' }], { at: mb }); mb.remove(); w.dispatchEvent(new w.Event('resize')); check('menu: goes when its button is gone', off(), 'closed');
    const mb2 = d.createElement('button'); mb2.textContent = 'Again'; d.getElementById('roll').prepend(mb2); UI.menu([{ label: 'One' }], { at: mb2 }); await settled(); mb2.remove(); d.dispatchEvent(new w.Event('scroll')); check('menu: ... also at a scroll after the row was drawn again', d.querySelectorAll('.ui-menu--made').length, 0);
    frame.style.width = was; go.remove(); d.body.style.cssText = ''; await settled(); d.querySelectorAll('.ui-menu--made').forEach((n) => n.remove());
  }
  const have = UI.attachments(d.getElementById('t'), { send() { throw new Error('not again'); } });
  have.have([{ name: 'a.pdf', size: 2048, type: 'application/pdf', result: 7 }]);
  check('tray: what the server has is shown, not sent', [have.items[0].state, have.items[0].result, have.items[0].there, have.busy], ['done', 7, true, false]);
  const got = []; UI.dropZone(d.getElementById('z'), { paste: d, onFiles: (f) => got.push(f.length) });
  const pasted = (text) => { const e = new w.Event('paste', { bubbles: true, cancelable: true }); e.clipboardData = { files: [new w.File(['x'], 'p.png', { type: 'image/png' })], getData: () => text }; d.body.dispatchEvent(e); return e.defaultPrevented; };
  check('files: a picture beside text is left alone', [pasted('words from a document'), pasted('')], [false, true]);

  /* ---- Several rows at once, folders, news for the viewer ---- */
  await open('<ul id="m" style="width:300px;padding:0"><li data-id="a" tabindex="0">a</li><li data-id="b" tabindex="0">b</li><li data-id="c" tabindex="0">c</li><li data-id="e" tabindex="0">e</li></ul><div id="bin" class="bin" style="height:60px;width:200px;margin-top:40px">Bin</div>', ['layers', 'menus', 'lists', 'viewer', 'frames'], { width: 900 });
  {
    const by = (x) => d.querySelector('#m [data-id="' + x + '"]'); let chosen = [], last = null, dropped = null;
    const many = UI.sortable(d.getElementById('m'), { selected: () => chosen, onChange: (x) => { last = x; }, onto: '.bin', onDrop: (x) => { dropped = x; } });
    chosen = [by('c'), by('a')]; key(by('a'), 'ArrowDown', { altKey: true });
    check('lists: selected rows move together, in their order', [many.order(), last.ids, last.id], [['b', 'a', 'c', 'e'], ['a', 'c'], 'a']);
    key(by('e'), 'ArrowUp', { altKey: true }); check('lists: one that is not selected moves alone', [many.order(), last.ids], [['b', 'a', 'e', 'c'], ['e']]);
    if (real) {
      drag(by('a'), at(by('a')), at(d.getElementById('bin')));
      check('lists: dropped onto a target', [dropped && dropped.ids, dropped && dropped.target.id, many.order().length, d.querySelectorAll('[data-ui-onto], [data-ui-held], .ui-sort__ghost').length], [['a', 'c'], 'bin', 4, 0]);
    }
    many.destroy(); let one = UI.sortable(d.getElementById('m'), { onChange: () => { one.destroy(); one = null; } });
    key(by('b'), 'ArrowDown', { altKey: true }); check('lists: taken down while it tells of a change', one, null);
    const at2 = d.getElementById('bin'); UI.menu([{ label: 'Save', href: 'a.txt', download: 'b.txt', title: 'tip', data: { fileId: 7, 'a-b': 1 }, icon: d.createElement('b') }], { at: at2 });
    w.dispatchEvent(new w.Event('resize')); const line = d.querySelector('a.ui-menu__item');
    check('menu: stays when the window changes its size, and a line takes more', [!!line, line && line.download, line && line.title, line && line.dataset.fileId, !!(line && line.querySelector('b'))], [true, 'b.txt', 'tip', '7', true]);
    d.dispatchEvent(new w.PointerEvent('pointerdown', { bubbles: true, pointerId: 1, pointerType: 'mouse', button: 0 }));
    let thrown = null; try { UI.menu([{ label: 'Odd', data: { 'a b': 1, 'c=d': 2, 'e>f': 3, 'g/h': 4, '': 5, ok: 6 } }, { label: 'Next' }], { at: at2 }); } catch (e) { thrown = e.name; }
    const odd = [...d.querySelectorAll('.ui-menu__item')];
    check('menu: a data key that is no attribute name is left out, not the menu', [thrown, odd.length, odd[0] && odd[0].dataset.ok, odd[0] && odd[0].hasAttribute('data-')], [null, 2, '6', false]);
    d.dispatchEvent(new w.PointerEvent('pointerdown', { bubbles: true, pointerId: 1, pointerType: 'mouse', button: 0 }));
    d.dispatchEvent(new w.PointerEvent('pointerdown', { bubbles: true, pointerId: 1, pointerType: 'mouse', button: 0 }));
    const fr = UI.frames(d.body.appendChild(d.createElement('div')), { size: [800, 600], frames: [{ polygon: [[0, 0], [90, 0], [90, 90], [0, 90]], note: 'x' }] });
    check('frames: own fields are a step', [fr.data(0, { note: 'y', polygon: [] }), fr.value()[0].note, fr.data(0, { note: 'y' }), fr.undo(), fr.value()[0].note], [true, 'y', false, true, 'x']); fr.destroy();
    const v = UI.viewer({ items: [{ src: 'x.png', name: 'x' }] });
    check('viewer: news for an open item', [v.update(0, { details: [{ label: 'State', value: 'ready' }] }), v.update('no.png', {})], [true, false]);
    v.update(0, { href: 'javascript:alert(1)', name: 'new.png' }); check('viewer: news is cleaned, and reaches the download', [/^javascript/.test(v.querySelector('.ui-viewer-download').getAttribute('href')), v.querySelector('.ui-viewer-download').getAttribute('download')], [false, 'new.png']); v.close();
    const once = UI.viewer({ items: [{ src: 'x.mp4', loop: false }, 'y.mp4'] });
    const film = () => once.querySelector('video'), first = film();
    const loops = [first.loop];
    for (const more of [{ details: [{ label: 'State', value: 'ready' }] }, { loop: true }, { name: 'z.mp4' }, { loop: false }]) { once.update(0, more); loops.push(film().loop); }
    check('viewer: loop false plays once, and an update changes the video on screen, not replaces it', [loops, film() === first], [[false, false, true, true, false], true]);
    const it0 = (loop) => { atEnd2 = false; once.update(0, { loop }); atEnd2 = true; };       // what the list says, with no video at its end
    let plays = 0, atEnd2 = true; first.loop = false; Object.defineProperty(first, 'ended', { configurable: true, get: () => atEnd2 }); first.play = () => { plays++; return Promise.resolve(); };
    once.update(0, { name: 'w.mp4' }); it0(true); first.loop = false; once.update(0, { name: 'v.mp4' }); const rests = plays; it0(false); first.loop = false; once.update(0, { loop: true }); once.update(0, { loop: true }); const begun = plays; atEnd2 = false; once.update(0, { loop: false }); once.update(0, { loop: true });
    check('viewer: a video that has ended begins again when loop turns on, and only then', [rests, begun, plays], [0, 1, 1]); once.update(0, { loop: false });
    once.update(1, { loop: false }); check('viewer: news for another video leaves the one on screen', film().loop, false); once.close();
    const both = UI.viewer({ items: ['y.mp4'] }); check('viewer: a video repeats unless told not to', both.querySelector('video').loop, true); both.close();
  }
  if (env.done) env.done(w);
};
