/* Checks of the optional parts (src/parts). tests/runtime.html runs them in a browser; every
   `real` check needs layout, focus or history of a real page. env: { check(name, got, want),
   tick(ms), load(body, { parts, width, height, before }) -> window, real } */
window.partsTests = async function (env) {
  'use strict';
  const { check, tick, load, real } = env;
  const near = (a, b, by = 2) => Math.abs(a - b) <= by;

  function pointer(w, node, type, x, y, more = {}) {
    node.dispatchEvent(new w.PointerEvent(type, Object.assign({ bubbles: true, composed: true, cancelable: true, pointerId: 1, pointerType: 'mouse', button: 0, clientX: x, clientY: y }, more)));
  }
  function drag(w, node, from, to, more) {
    pointer(w, node, 'pointerdown', from[0], from[1], more);
    pointer(w, node, 'pointermove', (from[0] + to[0]) / 2, (from[1] + to[1]) / 2, more);
    pointer(w, node, 'pointermove', to[0], to[1], more);
    pointer(w, node, 'pointerup', to[0], to[1], more);
  }
  const key = (w, node, k, more = {}) => node.dispatchEvent(new w.KeyboardEvent('keydown', Object.assign({ key: k, bubbles: true, composed: true, cancelable: true }, more)));
  const part = (el, name) => [...el.shadowRoot.querySelectorAll('[part]')].find((n) => n.part.contains(name));
  const parts = (el, name) => [...el.shadowRoot.querySelectorAll('[part]')].filter((n) => n.part.contains(name));

  /* ---- Windows: the sums ------------------------------------------------- */
  const three = '<main id="page" tabindex="-1"><button id="from">page</button></main>' +
    '<ui-window name="a" heading="Alpha" icon="search" dock="left right"><input id="in-a" value="1"></ui-window>' +
    '<ui-window name="b" heading="Beta" status="2 new" badge="2"><p id="in-b">b</p></ui-window>' +
    '<ui-window name="c" heading="Gamma" unsaved><p>c</p></ui-window>' +
    '<ui-window name="d" heading="Delta" lazy keep><p>d</p></ui-window><ui-switcher></ui-switcher>';
  let w = await load(three, { parts: ['layers', 'windows'], before: (win) => win.localStorage.removeItem('ui-windows:v1') });
  let d = w.document;
  let W = w.UIComponents.windows;
  const sums = W.sums, area = { x: 0, y: 0, w: 1200, h: 800 }, opt = { w: 1040, h: 760, minW: 360, minH: 240 };
  check('windows: a first place keeps a gap', sums.firstRect({ w: 500, h: 400, minW: 360, minH: 240 }, area, false), { x: 684, y: 16, w: 500, h: 400 });
  check('windows: a first place, right to left', sums.firstRect({ w: 500, h: 400, minW: 360, minH: 240 }, area, true).x, 16);
  check('windows: a window off the screen comes back whole', sums.clampRect({ x: 5000, y: -90, w: 500, h: 400 }, opt, area, false), { x: 700, y: 0, w: 500, h: 400 });
  check('windows: an area smaller than the smallest window', sums.clampRect({ x: 10, y: 10, w: 500, h: 400 }, opt, { w: 300, h: 200 }, false), { x: 0, y: 0, w: 300, h: 200 });
  check('windows: rubbish in storage gives the first place', sums.clampRect({ x: 'x' }, { w: 500, h: 400, minW: 360, minH: 240 }, area, false).w, 500);
  check('windows: resizing keeps the opposite corner', sums.resizeRect({ x: 100, y: 100, w: 500, h: 400 }, 'nw', 300, 300, opt, area), { x: 240, y: 260, w: 360, h: 240 });
  check('windows: resizing stops at the edge of the page', sums.resizeRect({ x: 100, y: 100, w: 500, h: 400 }, 'se', 9000, 9000, opt, area), { x: 100, y: 100, w: 1100, h: 700 });
  check('windows: snapping', [[600, 3], [3, 400], [1199, 400], [600, 400]].map(([x, y]) => sums.snapAt(x, y, area, ['left', 'right'])), ['full', 'left', 'right', null]);
  check('windows: no snapping to a side the window may not use', sums.snapAt(3, 400, area, ['right']), null);
  check('windows: a dock leaves the page its width', [sums.dockWidth(0.5, 1200, 360), sums.dockWidth(0.95, 1200, 360), sums.dockWidth(0.5, 600, 360)], [600, 880, null]);

  /* ---- Windows: opening, minimising, closing ----------------------------- */
  const el = (name) => d.querySelector(`ui-window[name="${name}"]`);
  const state = () => W.list().map((x) => x.state).join(' ');
  const pills = () => parts(d.querySelector('ui-switcher'), 'pill-main');
  await tick();
  check('windows: closed until asked for', state(), 'closed closed closed closed');
  const heard = [];
  ['ui-open', 'ui-minimise', 'ui-close', 'ui-load', 'ui-unload'].forEach((t) => d.addEventListener(t, (e) => heard.push(t + ':' + e.detail.name)));
  d.getElementById('from').focus();
  check('windows: open() says whether there is such a window', [W.open('a'), W.open('nobody')], [true, false]);
  check('windows: the state is on the element, for the page', [el('a').getAttribute('data-ui-state'), el('a').getAttribute('data-ui-layout')], ['open', 'float']);
  check('windows: the frame is a named dialog', [part(el('a'), 'frame').getAttribute('role'), part(el('a'), 'frame').getAttribute('aria-label')], ['dialog', 'Alpha']);
  check('windows: opening moves the focus into the window', [d.activeElement === el('a'), el('a').shadowRoot.activeElement.part.contains('handle')], [true, true]);
  W.open('b'); W.open('c'); W.open('d');
  check('windows: a fourth window puts the one used longest ago in the pills', state(), 'min open open open');
  check('windows: its pill names it', pills().map((n) => n.textContent), ['Alpha']);
  check('windows: a window that loads on demand is told to', heard.filter((x) => x.startsWith('ui-load')), ['ui-load:d']);
  key(w, el('d'), 'Escape');
  check('windows: Escape minimises', state(), 'min open open min');
  check('windows: ... and the keyboard goes to the pill', d.activeElement === d.querySelector('ui-switcher') && d.querySelector('ui-switcher').shadowRoot.activeElement.textContent, 'Delta');
  pills()[0].click();
  check('windows: a pill opens its window', state(), 'open open open min');
  part(el('b'), 'minimise').dispatchEvent(new w.MouseEvent('click', { bubbles: true, detail: 1 }));
  check('windows: a pill shows status and count', pills().map((n) => n.textContent), ['Beta2 new2', 'Delta']);
  W.attention('b');
  check('windows: a finished pill is marked and says so', [parts(d.querySelector('ui-switcher'), 'pill-done').length, /Beta/.test(pills()[0].getAttribute('aria-label'))], [1, true]);
  await W.close('b');
  check('windows: closing takes the pill away', [state(), pills().length], ['open closed open min', 1]);
  const asked = W.close('c');
  await tick();
  const box = d.querySelector('dialog[open]');
  check('windows: unsaved work asks first', !!box && el('c').getAttribute('data-ui-state'), 'open');
  if (box) [...box.querySelectorAll('button')].find((b) => b.classList.contains('ui-btn--danger') || /anyway/i.test(b.textContent)).click();
  await asked; await tick();
  check('windows: ... and then closes', el('c').getAttribute('data-ui-state'), 'closed');
  check('windows: the switcher closes with Delete', (() => { const p = pills()[0]; p.focus(); key(w, p, 'Delete'); return state(); })(), 'open closed closed closed');
  check('windows: a page loaded on demand is told to go', heard.filter((x) => x === 'ui-unload:d').length, 1);

  /* ---- Windows: layouts and words ---------------------------------------- */
  part(el('a'), 'layout').click();
  const menu = part(el('a'), 'menu');
  check('windows: the layout menu', [...menu.children].map((n) => n.getAttribute('aria-checked')), ['true', 'false', 'false', 'false']);
  key(w, menu.children[0], 'End');
  check('windows: arrows and End walk the menu', el('a').shadowRoot.activeElement === menu.children[3], true);
  key(w, menu.children[3], 'Escape');
  check('windows: Escape closes the menu, not the window', [!!part(el('a'), 'menu'), el('a').getAttribute('data-ui-state')], [false, 'open']);
  w.UIComponents.setStrings({ winMinimise: 'Klein' });
  check('windows: other words show at once', part(el('a'), 'minimise').getAttribute('aria-label'), 'Klein');
  el('a').setAttribute('heading', 'Omega');
  check('windows: a new heading shows at once', part(el('a'), 'title').textContent, 'Omega');

  /* ---- Windows: a framework redraws the page ------------------------------ */
  const input = d.getElementById('in-a');
  input.value = 'typed';
  const place = part(el('a'), 'frame').getAttribute('style');
  el('a').className = 'hot'; el('a').setAttribute('style', 'color: inherit'); el('a').removeAttribute('class'); el('a').removeAttribute('style');
  d.body.insertBefore(d.createElement('p'), el('a'));
  el('a').append(d.createElement('hr'));
  await tick();
  check('windows: redrawing the page changes nothing of the window', [part(el('a'), 'frame').getAttribute('style') === place, el('a').getAttribute('data-ui-state'), d.getElementById('in-a') === input && input.value], [true, 'open', 'typed']);
  check('windows: the content is still where the page put it', input.parentNode === el('a'), true);
  const gone = el('a');
  gone.remove();
  await tick();
  check('windows: an element the page takes away is gone', W.list().map((x) => x.name), ['b', 'c', 'd']);
  d.body.append(gone);
  await tick();
  check('windows: ... and back as it was', W.list().find((x) => x.name === 'a').state, 'open');

  /* ---- Windows: kept, and locked ------------------------------------------ */
  W.layout('a', 'full');
  const kept = JSON.parse(w.localStorage.getItem('ui-windows:v1'));
  check('windows: places are kept', [kept.wins.a.state, kept.prefs.a.layout], ['open', 'full']);
  W.closeAll();
  check('windows: a lock takes everything away and keeps what was saved', [state().includes('open'), JSON.parse(w.localStorage.getItem('ui-windows:v1')).wins.a.state], [false, 'open']);
  W.store('ui-windows');
  check('windows: ... and signing in brings it back', el('a').getAttribute('data-ui-state'), 'open');
  w.localStorage.setItem('ui-windows:v1', '{"wins":{"a":{"state":"evil"},"b":7},"prefs":{"a":{"rect":{"x":1},"ratio":9,"layout":"moon"}}}');
  W.store('ui-windows');
  check('windows: spoiled storage is ignored', state(), 'closed closed closed closed');
  if (env.done) env.done(w);

  /* ---- Windows: for an app that makes them on demand ----------------------- */
  w = await load('<ui-switcher max-live="1"></ui-switcher>', { parts: ['layers', 'windows'], phone: true, before: (win) => win.localStorage.setItem('made:v1', '{"wins":{"two":{"state":"open","order":2},"one":{"state":"min","order":1}},"prefs":{}}') });
  {
    const doc2 = w.document, api = w.UIComponents.windows, notes = [];
    api.store('made');
    check('windows: the names left from last time, oldest first', api.saved(), ['one', 'two']);
    const add = (name) => {
      const n = doc2.createElement('ui-window');
      n.setAttribute('name', name); n.setAttribute('lazy', '');
      n.glyph = () => { const g = doc2.createElement('b'); g.textContent = '*'; return g; };
      doc2.body.append(n);
      return n;
    };
    const one = add('one'), two = add('two');
    check('windows: a phone never starts under a window', [one, two].map((n) => n.getAttribute('data-ui-state') || n.ui.state), ['min', 'min']);
    check('windows: the app\'s own drawing is on the bar', one.shadowRoot.querySelector('[part~="app-icon"] b').textContent, '*');
    doc2.addEventListener('ui-minimise', (e) => notes.push(e.detail.name + ' ' + e.detail.by));
    doc2.addEventListener('ui-sleep', (e) => { notes.push('sleep ' + e.detail.name); if (e.detail.name === 'one') e.preventDefault(); });
    api.open('one');
    one.shadowRoot.querySelector('[part~="minimise"]').click();
    api.open('two');
    check('windows: who put a window away, and an app may keep an old page loaded', [notes, one.ui.loaded], [['one button', 'sleep one'], true]);
    api.minimise('two');
    let ran = 0;
    w.UIComponents.back.settled(() => { ran = w.history.state && w.history.state.uiLayers ? 1 : 2; });
    await tick(80);
    check('layers: settled() waits until Back\'s entries are right', ran, 2);
  }

  /* ---- Back, with an app that has history entries of its own --------------- */
  {
    w = await load('', { parts: ['layers'], width: 1000, height: 700 });
    const backed = [], open = (n) => w.UIComponents.back(() => backed.push(n));
    const at = () => { const st = w.history.state; return [st && st.app || 0, st && st.uiLayers || 0]; };
    w.history.pushState({ app: 5 }, '');
    let off = open('a'); await tick(60);
    check('layers: the app keeps its own state under a layer', at(), [5, 1]);
    w.history.back(); await tick(120);
    check('layers: Back closes the layer and not the app\'s own', [backed.join(), at()], ['a', [5, 0]]);
    off = open('b'); await tick(60);
    off(); await tick(0);
    const later = open('c');     // while the browser is still on its way back
    await tick(200);
    check('layers: one that opens while another closes stays open', [backed.join(), at()], ['a', [5, 1]]);
    w.history.pushState({ app: 6, uiLayers: 1 }, '');
    later(); await tick(700);
    check('layers: an entry left behind is stepped over', at()[1], 0);
    if (env.done) env.done(w);
  }

  /* ---- The viewer: the sums ------------------------------------------------ */
  const PIX = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="teal"/></svg>');
  const links = '<button id="from">x</button>' + [1, 2, 3].map((n) => `<a id="p${n}" href="${PIX}#${n}" data-ui-view="set"><img src="${PIX}" alt="Picture ${n}"></a>`).join('') + '<a id="solo" href="/one.png" data-ui-view>One</a>';
  w = await load(links, { parts: ['layers', 'viewer'], width: 1000, height: 700, before: (win) => win.localStorage.removeItem('ui-viewer-details') });
  d = w.document;
  const V = w.UIComponents.viewer, S = V.sums;
  const g = S.createGallery(['a', 'b', 'c'], 1);
  check('viewer: the ends stop', [g.step(1), g.step(1), g.index, g.label()], [true, false, 2, '3 / 3']);
  check('viewer: arrow keys mirror right to left', [S.keyDirection('ArrowRight'), S.keyDirection('ArrowRight', { rtl: true })], [1, -1]);
  check('viewer: a swipe needs a quarter of the width or a flick', [S.settleSwipe({ dx: -60, width: 400 }), S.settleSwipe({ dx: -110, width: 400 }), S.settleSwipe({ dx: -30, vx: -0.8, width: 400 }), S.settleSwipe({ dx: -110, width: 400, canNext: false })], [0, 1, 1, 0]);
  check('viewer: up opens the options, down closes', [S.settleVertical({ dy: -60 }), S.settleVertical({ dy: 130 }), S.settleVertical({ dy: 60, sheetOpen: true }), S.settleVertical({ dy: 30 })], ['sheet', 'close', 'close-sheet', '']);
  check('viewer: zooming keeps the point under the pointer', S.zoomAt({ s: 1, tx: 0, ty: 0 }, 2, 100, 50, { left: 0, top: 0, width: 200, height: 200 }), { s: 2, tx: 0, ty: 50 });
  check('viewer: a zoomed picture stays on the screen', S.clampPan({ s: 2, tx: 900, ty: -900 }, { w: 400, h: 300 }, { w: 500, h: 700 }), { s: 2, tx: 150, ty: 0 });
  check('viewer: a script is not a picture', [S.safeUrl('javascript:alert(1)'), S.safeUrl('data:text/html,x'), S.safeUrl('/a.png')], ['', '', '/a.png']);

  /* ---- The viewer: opening, moving, closing --------------------------------- */
  const view = () => d.querySelector('dialog.ui-viewer');
  const count = () => view().querySelector('.ui-viewer-counter').textContent;
  check('viewer: nothing to show opens nothing', V({ items: [{ src: 'javascript:1' }] }), null);
  d.getElementById('from').focus();
  d.getElementById('p2').click();
  check('viewer: a link opens its album at itself', view() && [view().open, count(), view().querySelector('.ui-viewer-slide-cur img').alt], [true, '2 / 3', 'Picture 2']);
  key(w, view(), 'ArrowRight');
  await tick(400);
  check('viewer: the right arrow goes on', [count(), view().querySelector('.ui-viewer-next').hidden], ['3 / 3', true]);
  key(w, view(), 'i');
  check('viewer: I opens the options', [view().querySelector('.ui-viewer-sheet').hidden, view().querySelector('.ui-viewer-options-toggle').getAttribute('aria-expanded')], [false, 'true']);
  check('viewer: the page knows something is open', w.UIComponents.layers.isOpen(), true);
  key(w, view(), 'Escape');
  check('viewer: Escape closes the options first', [!!view(), view() && view().querySelector('.ui-viewer-sheet').hidden], [true, true]);
  key(w, view(), 'Escape');
  check('viewer: ... then the viewer, and the focus goes back', [!!view(), d.activeElement.id], [false, 'from']);
  const ctrl = new w.MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true });
  d.addEventListener('click', (e) => { if (e === ctrl) e.preventDefault(); });
  d.getElementById('p1').dispatchEvent(ctrl);
  check('viewer: ctrl-click still opens a tab', !!view(), false);
  const did = [];
  V({ items: [{ src: PIX, name: 'boat.svg', text: 'A boat at sea', textLabel: 'Prompt', details: [{ label: 'Model', value: 'M1' }], data: 7 }], actions: [{ id: 'use', label: 'Use it', icon: 'sparkles' }, { id: 'drop', label: 'Delete', icon: 'trash', danger: true }], onAction: (id, data) => did.push(id, data) });
  key(w, view(), 'i');
  const said = view().querySelector('.ui-viewer-sheet').textContent;
  check('viewer: details and text of the app are shown', ['boat.svg', 'Model', 'M1', 'Prompt', 'A boat at sea'].filter((x) => !said.includes(x)), []);
  const acts = [...view().querySelectorAll('.ui-viewer-act')];
  check('viewer: the app\'s own actions first, a dangerous one last', [acts[0].textContent, acts[acts.length - 1].textContent], ['Use it', 'Delete']);
  acts[0].click();
  check('viewer: an action closes the viewer and tells the app which', [!!view(), did], [false, ['use', 7]]);
  V({ items: [PIX] });
  w.UIComponents.layers.closeAll();
  check('viewer: a lock closes it', !!view(), false);
  /* viewer: an action that keeps the viewer open */
  let starred = false, finishStar = null, presses = 0;
  V({ items: [{ src: PIX }], actions: () => [{ id: 'first', label: 'First', keep: true }, { id: 'star', label: starred ? 'Unstar' : 'Star', keep: true }], onAction: () => { presses++; return new Promise((yes) => { finishStar = yes; }); } });
  if (view().querySelector('.ui-viewer-sheet').hidden) key(w, view(), 'i');     // the last choice is remembered
  const star = () => view().querySelector('.ui-viewer-act[data-action="star"]');
  star().focus(); star().click(); star().click();
  check('viewer: keep: the viewer stays, the button is busy and focused, a second press does nothing', [view().open, star().getAttribute('aria-busy'), star().getAttribute('aria-disabled'), d.activeElement === star(), presses], [true, 'true', 'true', true, 1]);
  starred = true; finishStar(); await tick(30);
  check('viewer: keep: then the actions are drawn again, the focus on the same one', [star().textContent, star().hasAttribute('aria-busy'), d.activeElement === star()], ['Unstar', false, true]);
  w.UIComponents.layers.closeAll();
  if (env.done) env.done(w);

  /* ---- Windows: on a real page --------------------------------------------- */
  if (!real) return;
  w = await load(three.replace('unsaved', 'open') + '<style>#page{height:100vh}</style>', { parts: ['layers', 'windows'], width: 1200, height: 800, before: (win) => win.localStorage.removeItem('ui-windows:v1') });
  d = w.document; W = w.UIComponents.windows;
  await tick(60);
  const frameOf = (name) => part(el(name), 'frame');
  // Where it comes to rest: the short move it opens with is skipped, or the numbers depend on the clock.
  const at = (name) => {
    frameOf(name).getAnimations().forEach((a) => a.finish());
    const r = frameOf(name).getBoundingClientRect();
    return [r.left, r.top, r.width, r.height].map(Math.round);
  };
  check('windows: `open` starts open', el('c').getAttribute('data-ui-state'), 'open');
  await W.close('c');
  W.open('a');
  const edge = at('a');
  check('windows: 16 px from the edges', [1200 - edge[0] - edge[2], edge[1]], [16, 16]);
  const el2 = part(el('a'), 'edge-se'), c = [edge[0] + edge[2] - 4, edge[1] + edge[3] - 4];
  drag(w, el2, c, [c[0] - 400, c[1] - 300]);
  check('windows: resized by a corner', at('a').map((v, i) => near(v, [edge[0], edge[1], edge[2] - 400, edge[3] - 300][i])), [true, true, true, true]);
  const size = at('a');
  drag(w, part(el('a'), 'handle'), [size[0] + 60, size[1] + 20], [size[0] + 160, size[1] + 90]);
  check('windows: moved by the bar', at('a'), [size[0] + 100, size[1] + 70, size[2], size[3]]);
  key(w, part(el('a'), 'handle'), 'ArrowLeft');
  key(w, part(el('a'), 'handle'), 'ArrowDown', { altKey: true });
  check('windows: moved and resized by keys', at('a'), [size[0] + 76, size[1] + 70, size[2], size[3] + 24]);
  const p0 = at('a');
  drag(w, part(el('a'), 'handle'), [p0[0] + 60, p0[1] + 20], [2, 400]);
  check('windows: let go at the left edge, it docks', [el('a').getAttribute('data-ui-layout'), at('a')], ['left', [0, 0, 600, 800]]);
  check('windows: the page is told how much room is taken', w.getComputedStyle(d.documentElement).getPropertyValue('--ui-dock-left'), '600px');
  const native = () => !d.getElementById('from').dispatchEvent(new w.DragEvent('dragstart', { bubbles: true, cancelable: true }));
  const split = part(el('a'), 'divider');
  pointer(w, split, 'pointerdown', 595, 300);
  pointer(w, split, 'pointermove', 545, 300);
  const during = native();
  pointer(w, split, 'pointermove', 495, 300);
  pointer(w, split, 'pointerup', 495, 300);
  check('windows: the divider moves', at('a')[2], 500);
  check('layers: what a drag uncovers is not dragged by the browser instead', [during, native()], [true, false]);
  key(w, part(el('a'), 'divider'), 'End');
  check('windows: the divider stops where the page needs its width', [at('a')[2], part(el('a'), 'divider').getAttribute('aria-valuenow')], [880, '880']);
  drag(w, part(el('a'), 'handle'), [60, 20], [400, 300]);
  check('windows: pulled off the side, its own size again', [el('a').getAttribute('data-ui-layout'), at('a').slice(2)], ['float', p0.slice(2)]);
  W.open('b');
  check('windows: the one used last is in front', Number(w.getComputedStyle(frameOf('b')).zIndex) > Number(w.getComputedStyle(frameOf('a')).zIndex), true);
  pointer(w, d.getElementById('in-a'), 'pointerdown', 300, 300);
  await tick(60);
  check('windows: a press brings a window to the front', Number(w.getComputedStyle(frameOf('a')).zIndex) > Number(w.getComputedStyle(frameOf('b')).zIndex), true);
  W.minimise('a'); W.minimise('b');
  check('windows: a minimised window is not shown', w.getComputedStyle(frameOf('a')).display, 'none');
  W.layout('d', 'full'); W.open('d');
  const row = d.querySelector('ui-switcher').shadowRoot.querySelector('div').getBoundingClientRect();
  check('windows: a full window stops above the pills', at('d')[1] + at('d')[3] <= row.top, true);
  const first = pills()[0], box1 = first.getBoundingClientRect();
  drag(w, first, [box1.left + 10, box1.top + 10], [box1.left + 12, box1.top - 80]);
  await tick();
  check('windows: a pill pulled up closes its window', state().split(' ')[0], 'closed');
  // Scripts blocked: the content reads as a panel.
  const plain = await load('<ui-window name="n" heading="Notes"><p>inside</p></ui-window>', { parts: [] , width: 800, height: 600, css: ['windows'] });
  const lone = plain.document.querySelector('ui-window');
  // (Firefox gives the content as it is written, attr(heading), where the others give what it draws.)
  check('windows: without the script the content is on the page, with its heading', [plain.getComputedStyle(lone).display, plain.getComputedStyle(lone, '::before').content.replace('attr(heading)', '"Notes"'), lone.querySelector('p').offsetHeight > 0], ['block', '"Notes"', true]);
  // A phone.
  w = await load(three + '<ui-window name="f" heading="Frame"><iframe srcdoc="<input id=x>"></iframe></ui-window>', { parts: ['layers', 'windows'], width: 390, height: 700, before: (win) => win.localStorage.removeItem('ui-windows:v1') });
  d = w.document; W = w.UIComponents.windows;
  await tick(60);
  W.open('a'); await tick(60);
  check('windows: on a phone it fills the screen', [el('a').getAttribute('data-ui-layout'), at('a')], ['sheet', [0, 0, 390, 700]]);
  W.open('f'); await tick(60);
  check('windows: one at a time there, clear of the pills', [state(), at('f')[3] < 700], ['min closed closed closed open', true]);
  const inner = () => el('f').querySelector('iframe').contentDocument;
  inner().getElementById('x').value = 'kept';
  part(el('f'), 'minimise').click(); await tick(60);
  pills().find((n) => /Frame/.test(n.textContent)).click(); await tick(60);
  check('windows: a page inside a window is never loaded again', inner().getElementById('x') && inner().getElementById('x').value, 'kept');
  const bar = part(el('f'), 'bar');
  drag(w, bar, [150, 20], [152, 260], { pointerType: 'touch' });
  await tick(60);
  check('windows: pulled down, it goes to the pills', state(), 'min closed closed closed min');
  W.open('a'); await tick(60);
  w.history.back(); await tick(200);
  check('windows: Back puts it away', state(), 'min closed closed closed min');

  /* ---- The viewer: on a real page -------------------------------------------- */
  w = await load(links, { parts: ['layers', 'viewer'], width: 1000, height: 700, before: (win) => win.localStorage.removeItem('ui-viewer-details') });
  d = w.document;
  await tick(100);
  d.getElementById('p1').click();
  await tick(300);
  const pic = () => view().querySelector('.ui-viewer-slide-cur .ui-viewer-media');
  const stage = view().querySelector('.ui-viewer-stage');
  let rect = view().getBoundingClientRect();
  check('viewer: it covers the page', [rect.width, rect.height], [1000, 700]);
  stage.dispatchEvent(new w.WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: -200, clientX: 500, clientY: 350 }));
  check('viewer: the wheel zooms', pic().getBoundingClientRect().width > 410, true);
  key(w, view(), '0');
  check('viewer: 0 fits it again', Math.round(pic().getBoundingClientRect().width), 400);
  // The stage captures the pointer, so the browser's click and dblclick name the stage.
  const mouse = (type, x, y) => stage.dispatchEvent(new w.MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y }));
  const press = (node, x, y) => { pointer(w, node, 'pointerdown', x, y); pointer(w, node, 'pointerup', x, y); mouse('click', x, y); };
  press(pic(), 500, 350);
  check('viewer: a mouse click on the picture does not close it', !!view(), true);
  if (!view()) return;
  press(pic(), 500, 350); mouse('dblclick', 500, 350);
  check('viewer: a double click zooms', Math.round(pic().getBoundingClientRect().width), 1000);
  press(pic(), 500, 350); mouse('dblclick', 500, 350);
  check('viewer: ... and another fits it again', Math.round(pic().getBoundingClientRect().width), 400);
  drag(w, stage, [700, 350], [300, 355], { pointerType: 'touch' });
  await tick(500);
  check('viewer: a swipe goes to the next', count(), '2 / 3');
  const arrow = view().querySelector('.ui-viewer-prev');
  drag(w, arrow, [40, 350], [40, 350], { pointerType: 'touch' });
  check('viewer: a touch on an arrow does not hide the controls', view().classList.contains('ui-viewer-awake'), true);
  drag(w, arrow, [40, 350], [440, 355], { pointerType: 'touch' });
  await tick(500);
  check('viewer: a swipe may start on an arrow', count(), '1 / 3');
  drag(w, stage, [700, 350], [300, 355], { pointerType: 'touch' });
  await tick(500);
  drag(w, stage, [500, 300], [503, 560], { pointerType: 'touch' });
  await tick(100);
  check('viewer: pulled down, it closes', !!view(), false);
  d.getElementById('p1').click();
  await tick(100);
  w.history.back();
  await tick(300);
  check('viewer: Back closes it', !!view(), false);
  d.getElementById('p1').click();
  await tick(100);
  const ground = view().querySelector('.ui-viewer-slide-cur');
  pointer(w, ground, 'pointerdown', 200, 60); pointer(w, ground, 'pointerup', 200, 60);
  view().querySelector('.ui-viewer-stage').dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true, clientX: 200, clientY: 60 }));
  check('viewer: a mouse click beside the picture closes it', !!view(), false);
  if (env.done) env.done(w);
};
