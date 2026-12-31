/* Checks of the parts gallery, compare and crop. tests/runtime.html runs them with the same env as tests/parts-kit.js. */
window.partsMedia = async function (env) {
  'use strict';
  const { check, tick, load } = env;
  let w, d, UI;
  const open = async (body, parts, more) => { if (w && env.done) env.done(w); w = await load(body, Object.assign({ parts }, more)); d = w.document; UI = w.UIComponents; };
  const $ = (q) => d.querySelector(q), $$ = (q) => [...d.querySelectorAll(q)];
  const key = (k, more) => d.activeElement.dispatchEvent(new w.KeyboardEvent('keydown', Object.assign({ key: k, bubbles: true, cancelable: true }, more)));
  const until = async (fn, ms = 3000) => { for (let n = 0; n < ms / 20 && !fn(); n++) await tick(20); return !!fn(); };
  const art = (width, height, colour = 'teal') => { const c = Object.assign(document.createElement('canvas'), { width, height }), g = c.getContext('2d'); g.fillStyle = colour; g.fillRect(0, 0, width, height); return c.toDataURL('image/png'); };
  const small = art(8, 8), broad = art(16, 8, 'navy');
  const many = (n, more = () => ({})) => Array.from({ length: n }, (_, i) => Object.assign({ id: i, src: small + '#' + i, thumb: small, width: 300, height: 200, name: 'p' + i + '.png' }, more(i)));

  /* ---- Gallery ---- */
  await open('<div id="g" style="width: 640px"></div>', ['layers', 'viewer', 'gallery']);
  const { places, step } = UI.gallery.sums;
  {
    const sq = places([1, 2, .5, 1], { layout: 'square', width: 640, size: 200, gap: 8, foot: 20 });
    check('gallery: even tiles, as many columns as fit, with room for the words', [sq.boxes.map((b) => [b.x, b.y, b.w, b.h]), sq.height], [[[0, 0, 208, 228], [216, 0, 208, 228], [432, 0, 208, 228], [0, 236, 208, 228]], 464]);
    const rows = places([1.5, 1.5, 1.5, 1.5, .7, 1], { layout: 'rows', width: 640, size: 200, gap: 8 }), ends = {};
    rows.boxes.forEach((b) => { ends[b.y] = Math.max(ends[b.y] || 0, b.x + b.w); });
    check('gallery: rows are filled to the edge, the last one is not blown up', [Object.values(ends).slice(0, -1).every((x) => x === 640), rows.boxes.every((b) => b.h <= 240)], [true, true]);
    check('gallery: columns go on under the shortest', places([.5, 1, 1, 1], { layout: 'columns', width: 640, size: 200, gap: 8 }).boxes.map((b) => [b.x, b.y]), [[0, 0], [216, 0], [432, 0], [216, 216]]);
    check('gallery: the arrow down goes to what lies below, also from past the end of the last row', [step(sq.boxes, 0, 'down'), step(sq.boxes, 2, 'down'), step(sq.boxes, 3, 'up'), step(sq.boxes, 3, 'next')], [3, 3, 0, 3]);
  }
  let picks = [], ran = [];
  let g = UI.gallery($('#g'), { items: many(5000), select: true, size: 150, onSelect: (list) => { picks = list.map((x) => x.id); }, actions: [{ id: 'go', label: 'Go', key: 'Delete', run: (list) => { ran.push(list.length); } }] });
  const tiles = () => $$('.ui-gallery__tile'), face = (id) => g.tileOf(id).querySelector('.ui-gallery__face');
  check('gallery: of five thousand only those near the window are in the page', [tiles().length > 10 && tiles().length < 120, g.total, parseInt($('.ui-gallery__canvas').style.height, 10) > 100000], [true, 5000, true]);
  w.scrollTo(0, 60000); await tick(80);
  check('gallery: ... and others further down', [tiles().every((n) => Number(n.dataset.id) > 500), tiles().length < 120], [true, true]);
  w.scrollTo(0, 0); await tick(80);
  check('gallery: one stop for Tab, a name, a place in the list', [$$('.ui-gallery__face[tabindex="0"]').length, face(0).getAttribute('aria-label'), g.tileOf(0).getAttribute('aria-setsize'), face(0).getAttribute('role')], [1, 'p0.png', '5000', 'link']);
  face(0).focus(); key('ArrowRight'); key('ArrowDown');
  check('gallery: the arrows go through the grid', d.activeElement === face(5), true);
  key('End'); check('gallery: End brings the last one into the page', [d.activeElement === face(4999), w.scrollY > 100000], [true, true]);
  key('Home'); await tick(80);
  check('gallery: Home the first', [d.activeElement === face(0), w.scrollY], [true, 0]);
  key(' '); key('ArrowRight', { shiftKey: true }); key('ArrowRight', { shiftKey: true });
  check('gallery: Space chooses, Shift and the arrows reach on', [picks, face(1).getAttribute('role'), face(1).getAttribute('aria-checked'), $('.ui-gallery__bar strong').textContent], [[0, 1, 2], 'checkbox', 'true', '3 selected']);
  key('Delete'); await tick();
  check('gallery: an action by its key, and choosing is over', [ran, g.selecting, picks, $('.ui-gallery__bar').hidden], [[3], false, [], true]);
  const click = (id, more) => face(id).dispatchEvent(new w.MouseEvent('click', Object.assign({ bubbles: true, cancelable: true, detail: 1 }, more)));
  click(2, { ctrlKey: true }); click(5, { shiftKey: true }); click(3);
  check('gallery: Ctrl, Shift, then plain presses choose', picks, [2, 4, 5]);
  key('Escape'); check('gallery: Escape ends it', [g.selecting, picks], [false, []]);
  {
    const at = (id) => { const r = face(id).getBoundingClientRect(); return { clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }; };
    const send = (type, id, more) => face(id).dispatchEvent(new w.PointerEvent(type, Object.assign({ bubbles: true, cancelable: true, pointerId: 7, pointerType: 'mouse', isPrimary: true }, at(id), more)));
    send('pointerdown', 1); send('pointermove', 2); await tick(40); send('pointermove', 6); await tick(40); send('pointermove', 4); await tick(40); send('pointerup', 4);
    check('gallery: a drag over several chooses them, and lets go of those it comes back from', picks, [1, 2, 3, 4]);
    g.selecting = false; await tick();
    send('pointerdown', 1, { pointerType: 'touch' }); await tick(450); send('pointermove', 3, { pointerType: 'touch' }); await tick(40); send('pointerup', 3, { pointerType: 'touch' });
    check('gallery: a finger rests first', picks, [1, 2, 3]);
    g.selected = []; await tick();
    check('gallery: ... and nothing chosen ends it', g.selecting, false);
  }
  g.remove([0, 1]); check('gallery: taken away', [g.total, g.tileOf(1), face(2).getAttribute('aria-label')], [4998, null, 'p2.png']);
  const kept = g.tileOf(3); g.items = g.items.slice(0, 40); check('gallery: other items, the same tiles', [g.total, g.tileOf(3) === kept], [40, true]);
  g.update(3, { name: 'other.png' }); check('gallery: news for one', [face(3).getAttribute('aria-label'), g.tileOf(3) === kept], ['other.png', false]);

  /* into the viewer and back */
  click(4); const dialog = $('dialog.ui-viewer');
  check('gallery: opens in the viewer, in the same order', [dialog.open, dialog.querySelector('.ui-viewer-counter').textContent], [true, '3 / 40']);
  dialog.querySelector('.ui-viewer-next').click(); await tick(400); dialog.dismiss();
  check('gallery: the focus comes back to the one seen last', [$('dialog.ui-viewer'), d.activeElement === face(5)], [null, true]);
  g.destroy(); check('gallery: gone', [$('#g').children.length, UI.gallery.of($('#g'))], [0, undefined]);

  /* pages from a server, failures, days */
  const asked = []; let fail = true;
  g = UI.gallery($('#g'), { size: 150, page: 20, group: 'day', source: async ({ offset, limit, cursor }) => {
    asked.push([offset, cursor]); if (offset === 20 && fail) { fail = false; throw new Error('gone'); }
    return { items: many(limit, (i) => ({ id: offset + i, date: new Date(new Date().getFullYear(), (new Date().getMonth() + 6) % 12, 20 - Math.floor((offset + i) / 15)) })), total: 45, next: 'c' + offset };
  } });
  check('gallery: waiting is drawn', [$('.ui-gallery').getAttribute('aria-busy'), $$('.ui-gallery__wait .ui-skeleton').length], ['true', 12]);
  await until(() => g.items.length); w.scrollTo(0, 400); await until(() => $('.ui-gallery__tail button'));
  check('gallery: a page that fails leaves the rest and a button', [g.items.length, $('.ui-gallery__tail [role="alert"]').textContent], [20, 'The rest could not be loaded.']);
  $('.ui-gallery__tail button').click(); await until(() => g.items.length >= 40); w.scrollTo(0, 5000); await until(() => g.items.length >= 45);
  check('gallery: page after page to the end, with the cursor', [asked, g.items.length, $('.ui-gallery__tail').children.length], [[[0, null], [20, 'c0'], [20, 'c0'], [40, 'c20']], g.items.length, 0]);
  w.scrollTo(0, 0); await tick(80);
  check('gallery: days have headings', $$('.ui-gallery__title').slice(0, 2).map((n) => n.textContent), [UI.formatDate(new Date(new Date().getFullYear(), (new Date().getMonth() + 6) % 12, 20), { weekday: 'long', day: 'numeric', month: 'long' }), UI.formatDate(new Date(new Date().getFullYear(), (new Date().getMonth() + 6) % 12, 19), { weekday: 'long', day: 'numeric', month: 'long' })]);
  g.destroy();
  g = UI.gallery($('#g'), { items: async () => { throw new Error('no'); } }); await tick();
  check('gallery: nothing came', !!$('.ui-gallery .ui-fault button'), true); g.destroy();
  g = UI.gallery($('#g'), { items: [], empty: 'No pictures yet' }); check('gallery: nothing there', $('.ui-empty').textContent, 'No pictures yet'); g.destroy();

  /* shapes that are not known, broken pictures, files, a job */
  g = UI.gallery($('#g'), { layout: 'rows', size: 100, captions: 'below', items: [{ id: 'a', src: broad }, { id: 'b', src: 'not-there.png' }, { id: 'c', src: 'x/plan.zip', size: 2048 }, { id: 'e', state: 'busy', note: 'Making it' }, { id: 'v', src: '../specimen/media/clip.webm', seconds: 65 }],
    tools: (it) => (it.id === 'a' ? [{ label: 'Info', icon: 'info', run: () => ran.push('info') }] : []) });
  // Twice as wide as high. How high depends on the row: the video beside it can bring its own shape before or after.
  const wide = () => { const f = g.tileOf('a').querySelector('.ui-gallery__face'); return Math.round(10 * f.offsetWidth / f.offsetHeight) / 10; };
  await until(() => g.tileOf('b').dataset.uiState === 'broken' && wide() === 2);
  check('gallery: the shape is learned from the picture', wide(), 2);
  check('gallery: broken, a file, a job, a video', [g.tileOf('b').dataset.uiState, g.tileOf('c').querySelector('.ui-gallery__sign').textContent, g.tileOf('e').dataset.uiState, g.tileOf('v').querySelector('.ui-gallery__badge').textContent], ['broken', 'ZIP · 2 kB', 'busy', '1:05']);
  g.tileOf('a').querySelector('.ui-gallery__tool').click(); check('gallery: a button on a tile', ran.pop(), 'info');
  g.update('e', { state: undefined, src: small, name: 'done.png' }); check('gallery: the job is done', [face('e').getAttribute('role'), face('e').getAttribute('aria-label')], ['link', 'done.png']);
  g.destroy();

  /* one row, right to left, links */
  await open('<div dir="rtl" style="width: 300px"><div id="g" data-ui-gallery="strip"><a href="' + small + '" download="one.png"><img src="' + small + '" alt="One" width="30" height="20"></a><a href="' + broad + '"><img src="' + broad + '" alt="Two" width="30" height="20"></a><a href="' + small + '#3"><img src="' + small + '" alt="Three" width="30" height="20"></a></div></div>', ['layers', 'viewer', 'gallery']);
  g = UI.gallery.of($('#g')); const x = (id) => g.tileOf(g.items[id].src).getBoundingClientRect();
  check('gallery: links become a strip, from the right where people read so', [g.items.map((it) => it.alt), x(0).left > x(1).left, Math.round(x(0).right), x(0).height], [['One', 'Two', 'Three'], true, Math.round($('.ui-gallery__view').getBoundingClientRect().right - 4), 120]);
  check('gallery: buttons at the ends', [$('.ui-gallery__nudge--start').hidden, $('.ui-gallery__nudge--end').hidden], [true, false]);
  $('.ui-gallery__face').focus(); key('ArrowLeft'); check('gallery: the left arrow is the next one there', d.activeElement.getAttribute('aria-label'), 'Two');

  /* an order of one's own */
  await open('<div id="g" style="width: 640px"></div>', ['layers', 'lists', 'viewer', 'gallery']);
  let order = null; g = UI.gallery($('#g'), { items: many(6), size: 150, sort: true, onOrder: (e) => { order = e; } });
  g.tileOf(0).querySelector('.ui-gallery__face').focus(); key('ArrowRight', { altKey: true });
  check('gallery: Alt and an arrow moves a tile, and it is where it says', [order && order.order.slice(0, 3), g.items.map((it) => it.id).slice(0, 3), g.tileOf(0).style.left !== '0px', d.activeElement.closest('.ui-gallery__tile').dataset.id], [['1', '0', '2'], [1, 0, 2], true, '0']);

  /* everything of a server's list, and two fingers */
  await open('<div id="g" style="width: 640px"></div>', ['layers', 'viewer', 'gallery', 'compare']);
  let told = null;
  g = UI.gallery($('#g'), { size: 150, page: 20, select: true, onSelect: (_, chosen) => { told = chosen; }, source: async ({ offset, limit }) => ({ items: many(limit, (i) => ({ id: offset + i })), total: 200 }) });
  await until(() => g.items.length); g.selecting = true;
  $('.ui-gallery__bar [data-act="all"]').click(); $$('.ui-gallery__tile')[1].querySelector('.ui-gallery__face').click();
  check('gallery: all of a server\'s list, but one', [told, $('.ui-gallery__bar strong').textContent], [{ all: true, except: ['1'] }, '199 selected']);
  w.scrollTo(0, 400); await until(() => g.items.length > 20);
  check('gallery: ... and what is loaded afterwards is chosen too', [g.tileOf(21) && g.tileOf(21).hasAttribute('data-ui-chosen'), g.chosen], [true, { all: true, except: ['1'] }]);
  $('.ui-gallery__bar [data-act="end"]').click(); check('gallery: over', g.chosen, { all: false, ids: [] });
  {
    const cv = $('.ui-gallery__canvas'), finger = (id, x) => new w.Touch({ identifier: id, target: cv, clientX: x, clientY: 200 });
    const send = (type, list) => cv.dispatchEvent(new w.TouchEvent(type, { touches: list, cancelable: true, bubbles: true }));
    send('touchstart', [finger(1, 200), finger(2, 300)]); send('touchmove', [finger(1, 100), finger(2, 400)]); await tick(60); send('touchend', []);
    check('gallery: two fingers make the tiles larger', [g.size, $$('.ui-gallery__tile')[0].offsetWidth > 300], [450, true]);
  }
  g.destroy();

  /* ---- Compare ---- */
  g = UI.gallery($('#g'), { items: many(4), select: true, size: 150 });
  g.selected = [0, 2]; check('gallery: two chosen can be compared', $$('.ui-gallery__bar button').map((b) => b.textContent).includes('Compare'), true);
  [...$$('.ui-gallery__bar button')].find((b) => b.textContent === 'Compare').click(); await tick();
  let whole = $('dialog.ui-compare-dialog');
  check('compare: over the whole screen, with their names', [whole.open, [...whole.querySelectorAll('.ui-compare__name')].map((n) => n.textContent), d.activeElement.getAttribute('role')], [true, ['p0.png', 'p2.png'], 'slider']);
  key('ArrowRight'); key('ArrowRight', { shiftKey: true }); check('compare: the arrows move the divider', [whole.compare.at, d.activeElement.getAttribute('aria-valuetext')], [61, 'p0.png: 61%']);
  key('Home'); check('compare: ... to the end', whole.compare.at, 0);
  key('+'); key('+'); check('compare: zoomed, both alike', [whole.compare.zoom, new Set([...whole.querySelectorAll('.ui-compare__media')].map((m) => m.style.transform)).size], [1.5625, 1]);
  whole.dispatchEvent(new w.Event('cancel', { cancelable: true })); await tick(); check('compare: Escape closes it, the gallery stays as it was', [$('dialog.ui-compare-dialog'), g.selected.length], [null, 2]); g.destroy();

  await open('<div id="c" style="width: 700px" data-ui-compare="slide" data-at="30"><img src="' + broad + '" alt="Old one" data-label="Old"><img src="' + art(16, 8, 'red') + '" alt="New one"></div>', ['layers', 'viewer', 'compare']);
  let c = UI.compare.of($('#c')); await tick(60);
  const st = () => $('.ui-compare__stage'), pane = (n) => $(`.ui-compare__pane[data-n="${n}"]`), css = (n, p) => w.getComputedStyle(pane(n))[p];
  check('compare: from markup', [c.mode, c.at, $$('.ui-compare__name').map((n) => n.textContent), st().offsetWidth, st().offsetHeight], ['slide', 30, ['Old', 'New one'], 700, 350]);
  check('compare: each is cut at the divider', [css(0, 'clipPath'), css(1, 'clipPath')], ['inset(0px 70% 0px 0px)', 'inset(0px 0px 0px 30%)']);
  { const r = st().getBoundingClientRect(), send = (type, x) => st().dispatchEvent(new w.PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 3, pointerType: 'mouse', clientX: r.left + x, clientY: r.top + 90 }));
    send('pointerdown', 210); send('pointermove', 350); send('pointermove', 525); send('pointerup', 525); check('compare: dragged from anywhere', c.at, 75);
    st().dispatchEvent(new w.WheelEvent('wheel', { deltaY: -200, bubbles: true, cancelable: true })); check('compare: the wheel is the page\'s', c.zoom, 1);
    c.zoom = 4; send('pointerdown', 300); send('pointermove', 320); send('pointermove', 340); send('pointerup', 340); check('compare: zoomed, a drag moves both', /translate\(40px, 0px\) scale\(4\)/.test($('.ui-compare__media').style.transform), true); c.zoom = 1; }
  c.mode = 'side'; check('compare: side by side', [st().dataset.uiStand, pane(0).offsetWidth, pane(1).getBoundingClientRect().left > pane(0).getBoundingClientRect().right], ['beside', 349, true]);
  c.mode = 'over'; c.at = 20; check('compare: see-through', css(1, 'opacity'), '0.2');
  c.mode = 'flicker'; const off = () => [0, 1].map((n) => css(n, 'visibility')).join(); const was = off(); await until(() => off() !== was, 1500); check('compare: by turns', [was, off()], ['visible,hidden', 'hidden,visible']);
  c.mode = 'difference'; check('compare: what differs', css(1, 'mixBlendMode'), 'difference');
  c.swap(); check('compare: swapped', $$('.ui-compare__name').map((n) => n.textContent), ['New one', 'Old']);
  d.documentElement.dir = 'rtl'; c.mode = 'slide'; c.at = 25; check('compare: right to left the first is on the right', [css(0, 'clipPath'), css(1, 'clipPath')], ['inset(0px 0px 0px 75%)', 'inset(0px 25% 0px 0px)']); d.documentElement.dir = '';
  c.items = [small, 'not-there.png']; await until(() => pane(1).dataset.uiState); check('compare: a broken one says so', !!pane(1).querySelector('[role="alert"]'), true);
  c.destroy(); c = UI.compare($('#c'), { items: [small, small], along: 'y', at: 25 });
  check('compare: the divider lies flat', [css(0, 'clipPath'), css(1, 'clipPath'), $('.ui-compare__line').offsetWidth === st().offsetWidth], ['inset(0px 0px 75%)', 'inset(25% 0px 0px)', true]);
  $('.ui-compare__line').focus(); key('ArrowDown'); check('compare: ... and goes down with the arrow', c.at, 26);
  c.destroy(); c = UI.compare($('#c')); c.destroy(); check('compare: the page as it was', $$('#c > img').length, 2);

  c = UI.compare($('#c'), { items: ['../specimen/media/clip.webm', '../specimen/media/clip.webm#2'], mode: 'side' });
  await until(() => [...$$('#c video')].every((v) => v.readyState > 2)); const film = $$('#c video');
  c.seek(2); await until(() => film.every((v) => !v.seeking)); film[1].currentTime = 1; c.play(); await tick(900);
  check('compare: two videos on one clock', [film.every((v) => !v.paused), Math.abs(film[0].currentTime - film[1].currentTime) < .15], [true, true]);
  c.pause(); check('compare: both stand still', film.map((v) => v.paused), [true, true]); c.destroy();

  /* from the viewer: one, then another */
  {
    const v = UI.viewer({ items: many(3) }), b = v.querySelector('.ui-viewer-compare');
    b.click(); check('viewer: one is marked for comparing', [b.getAttribute('aria-pressed'), v.querySelector('.ui-viewer-note').hidden], ['true', false]);
    v.querySelector('.ui-viewer-next').click(); await tick(400); check('viewer: the button names it at the next', b.getAttribute('aria-label'), 'Compare with p0.png');
    b.click(); whole = $('dialog.ui-compare-dialog'); check('viewer: both are compared', [...whole.querySelectorAll('.ui-compare__name')].map((n) => n.textContent), ['p0.png', 'p1.png']);
    whole.dismiss(); check('viewer: ... and it is there again', [v.open, b.getAttribute('aria-pressed')], [true, 'false']); v.dismiss();
  }

  /* the viewer: more at the end, the small picture until the large one is there */
  {
    const seen = [], v = UI.viewer({ items: [{ src: small, thumb: broad, width: 400, height: 200 }], onShow: (i) => seen.push(i), onClose: (i) => seen.push('closed ' + i) });
    const under = v.querySelector('.ui-viewer-under');
    check('viewer: the small picture stands in for the large one, as large', !under || under.offsetWidth === Math.min(400, under.offsetWidth) && under.offsetWidth === 2 * under.offsetHeight, true);
    v.add({ src: broad, name: 'two' }); v.querySelector('.ui-viewer-next').click(); await tick(400); v.dismiss();
    check('viewer: more at the end, and what is shown is told', [v.querySelector('.ui-viewer-counter').textContent, seen], ['2 / 2', [0, 1, 'closed 1']]);
  }

  /* ---- Crop ---- */
  await open('<div id="e" style="width: 700px"></div><input id="f" type="file" data-ui-crop="circle" data-width="20" data-height="20">', ['layers', 'crop']);
  {
    const { place, back, inside, fit, stretch, toNumbers, fromNumbers } = UI.crop.sums, near = (a, b) => a.every((n, i) => Math.abs(n - b[i]) < 1e-6);
    const s = fit({ turn: 90, flipX: true, flipY: false, angle: 12, x: 300, y: -20, w: 500, h: 400 }, 800, 600), m = place(s, 2, 30, 40);
    check('crop: a point on the screen is found in the picture, and back', near(back(m, m[0] * 7 + m[2] * -9 + m[4], m[1] * 7 + m[3] * -9 + m[5]), [7, -9]), true);
    check('crop: a leaning piece is moved and made smaller until it fits', [inside(s, 800, 600), Math.abs(s.w / s.h - 1.25) < 1e-9], [true, true]);
    const pulled = stretch({ turn: 0, angle: 0, x: 0, y: 0, w: 100, h: 100 }, 1, 1, 900, 20, 0, 400, 300);
    check('crop: a corner stops at the edge one way and goes on the other way', [Math.round(pulled.w), Math.round(pulled.h), Math.round(pulled.x)], [250, 120, 75]);
    const n = toNumbers(Object.assign({ shape: 'free', light: 0, contrast: 0, colour: 0, warmth: 0 }, s), 800, 600), again = toNumbers(fromNumbers(n, 800, 600), 800, 600);
    check('crop: the numbers give the same piece again', [again.x - n.x, again.y - n.y, again.width - n.width, again.height - n.height].every((v) => Math.abs(v) <= 1), true);
  }
  // Four quarters: red, green, blue, white.
  const four = document.createElement('canvas'), fg = four.getContext('2d'); four.width = 400; four.height = 200;
  ['red', 'lime', 'blue', 'white'].forEach((c, n) => { fg.fillStyle = c; fg.fillRect((n % 2) * 200, n > 1 ? 100 : 0, 200, 100); });
  const pixels = async (blob, ...at) => { const b = await createImageBitmap(blob), c = Object.assign(document.createElement('canvas'), { width: b.width, height: b.height }), x = c.getContext('2d'); x.drawImage(b, 0, 0); return at.map(([u, v]) => [...x.getImageData(Math.floor(u * b.width), Math.floor(v * b.height), 1, 1).data].join()); };
  const corners = [[.1, .1], [.9, .1], [.1, .9], [.9, .9]], RED = '255,0,0,255', LIME = '0,255,0,255', BLUE = '0,0,255,255', WHITE = '255,255,255,255', BLACK = '0,0,0,255';
  const heardOf = [];
  let e = UI.crop($('#e'), { src: four.toDataURL('image/png'), tools: ['crop', 'light', 'mask', 'file'], onChange: (x) => heardOf.push(x) });
  await e.ready; const board = () => $('.ui-crop__stage'), press = (label) => [...$$('.ui-crop button')].find((b) => (b.getAttribute('aria-label') || b.textContent) === label).click();
  check('crop: the whole picture to begin with', [e.edit.x, e.edit.y, e.edit.width, e.edit.height, e.edit.matrix, e.canUndo], [0, 0, 400, 200, null, false]);
  [...$$('.ui-crop button')].find((b) => b.title === 'Turn right').click(); check('crop: turned right', [await pixels(await e.blob(), ...corners), e.edit.width, e.edit.height], [[BLUE, RED, WHITE, LIME], 200, 400]);
  press('Swap left and right'); check('crop: and flipped', await pixels(await e.blob(), ...corners), [RED, BLUE, LIME, WHITE]);
  press('Undo'); press('Undo'); check('crop: undone', [await pixels(await e.blob(), ...corners), e.canUndo, e.canRedo], [[RED, LIME, BLUE, WHITE], false, true]);
  press('Square'); check('crop: a square in the middle', [e.edit.x, e.edit.y, e.edit.width, e.edit.height], [100, 0, 200, 200]);
  press('16:9'); press('16:9'); check('crop: a shape pressed again is turned', [e.shape, Math.abs(e.edit.width / e.edit.height - 9 / 16) < .01], ['9:16', true]);
  e.reset(); await tick(250);
  const box = () => board().getBoundingClientRect(), send = (target, type, x, y, id = 1) => target.dispatchEvent(new w.PointerEvent(type, { bubbles: true, cancelable: true, pointerId: id, pointerType: 'touch', clientX: box().left + x, clientY: box().top + y }));
  { const r = $('.ui-crop__edge[data-edge="right"]').getBoundingClientRect(), x = r.left + 16 - box().left, k = (x - 24) / 400;
    send($('.ui-crop__edge[data-edge="right"]'), 'pointerdown', x, 200); send(board(), 'pointermove', x - 200 * k, 200); send(board(), 'pointerup', x - 200 * k, 200); await tick(300);
    check('crop: the right edge drawn in', [e.edit.x, e.edit.width, e.edit.height], [0, 200, 200]);
    send(board(), 'pointerdown', 300, 200); send(board(), 'pointermove', 200, 200); send(board(), 'pointermove', -900, 200); send(board(), 'pointerup', -900, 200); await tick(300);
    check('crop: the picture moved under the frame, to its end', [e.edit.x, await pixels(await e.blob(), ...corners)], [200, [LIME, LIME, WHITE, WHITE]]);
    send(board(), 'pointerdown', 300, 200, 1); send(board(), 'pointerdown', 400, 200, 2); send(board(), 'pointermove', 250, 200, 1); send(board(), 'pointermove', 450, 200, 2); send(board(), 'pointerup', 250, 200, 1); send(board(), 'pointerup', 450, 200, 2); await tick(300);
    check('crop: two fingers come closer', [e.edit.width, e.edit.height], [100, 100]); }
  board().focus(); key('ArrowLeft'); key('ArrowLeft'); key('-'); const steps = heardOf.length; key('z', { ctrlKey: true }); key('z', { ctrlKey: true });
  check('crop: the arrows and minus, undone with Ctrl Z', [heardOf.length - steps, e.edit.width], [2, 100]);
  $('.ui-crop__edge[data-edge="left"]').focus(); key('ArrowRight', { shiftKey: true }); check('crop: an edge by the arrows', e.edit.width, 90);
  e.reset(); { const input = $('.ui-crop__slider input'); input.value = '10'; input.dispatchEvent(new w.Event('input', { bubbles: true })); const leaning = e.edit; input.value = '0'; input.dispatchEvent(new w.Event('input', { bubbles: true }));
    check('crop: leaning over takes a smaller piece, back upright it is whole again', [leaning.angle, leaning.width < 400, e.edit.width], [10, true, 400]); }
  e.reset(); press('Light'); e.edit = { contrast: -100 }; check('crop: no contrast is grey', (await pixels(await e.blob(), [.1, .1]))[0], '128,128,128,255');
  await tick(60); check('crop: the page shows it with the same matrix', /url\(/.test($('.ui-crop__shot').style.filter), true);
  press('Before and after'); check('crop: before and after', [$('.ui-crop__line').hidden, $('.ui-crop__line').getAttribute('aria-valuenow')], [false, '50']);
  e.edit = {}; press('Mask');
  { const x = box().width / 4, y = 100; check('crop: no mask yet', await e.mask(), null);
    e.reset(); e.tool = 'mask'; await tick(250); send(board(), 'pointerdown', x, y); send(board(), 'pointermove', x + 30, y); send(board(), 'pointerup', x + 30, y);
    const k = 400 / box().width, at = [[(x + 15) / box().width, .5 + (y - box().height / 2) * k / 200], [.9, .9]];
    check('crop: painted white on black', [await pixels(await e.mask(), ...at), e.strokes.length], [[WHITE, BLACK], 1]);
    check('crop: ... black on white, or see-through', [await pixels(await e.mask({ as: 'black' }), ...at), await pixels(await e.mask({ as: 'clear' }), ...at)], [[BLACK, WHITE], ['0,0,0,0', BLACK]]);
    e.turn(1); check('crop: the mask turns with the picture', (await pixels(await e.mask(), [1 - at[0][1], at[0][0]]))[0], WHITE); e.undo();
    press('Invert'); check('crop: inverted', await pixels(await e.mask(), ...at), [BLACK, WHITE]); e.undo();
    press('Erase'); send(board(), 'pointerdown', x + 15, y); send(board(), 'pointerup', x + 15, y); check('crop: rubbed out', (await pixels(await e.mask(), ...at))[0], BLACK); press('Erase');
    press('Undo'); check('crop: undo brings the paint back', (await pixels(await e.mask(), ...at))[0], WHITE);
    press('Clear'); check('crop: cleared', await e.mask(), null);
    press('Draw around'); send(board(), 'pointerdown', x, y - 40); [[x + 80, y - 40], [x + 80, y + 40], [x, y + 40]].forEach(([u, v]) => send(board(), 'pointermove', u, v)); send(board(), 'pointerup', x, y + 40);
    check('crop: what is drawn around is filled', await pixels(await e.mask(), [(x + 40) / box().width, at[0][1]], at[1]), [WHITE, BLACK]); press('Brush'); press('Clear');
    board().focus(); key(' '); key('ArrowRight', { shiftKey: true }); board().dispatchEvent(new w.KeyboardEvent('keyup', { key: ' ', bubbles: true })); check('crop: painted from the keyboard', [e.strokes.length, e.strokes[0].points.length > 2], [1, true]);
    const wide = e.edit.width; send(board(), 'pointerdown', 300, 200, 1); send(board(), 'pointerdown', 400, 200, 2); send(board(), 'pointermove', 200, 200, 1); send(board(), 'pointermove', 500, 200, 2); send(board(), 'pointerup', 200, 200, 1); send(board(), 'pointerup', 500, 200, 2); await tick(60);
    check('crop: two fingers in the mask come closer and leave the piece and the paint alone', [parseFloat($('.ui-crop__frame').style.width) > 1.5 * box().width, e.edit.width === wide, e.strokes.length], [true, true, 1]); press('Clear'); }
  { const first = await e.blob({ width: 100, type: 'image/jpeg' }), b = await createImageBitmap(first); check('crop: the size and type asked for', [b.width, b.height, first.type], [100, 50, 'image/jpeg']); }
  e.shape = 'circle'; check('crop: a circle has see-through corners', (await pixels(await e.blob(), [.02, .02]))[0].split(',')[3], '0');
  e.load('nothing-here.png'); await until(() => board().dataset.uiState === 'broken'); check('crop: a broken picture says so', !!$('.ui-crop__wait [role="alert"]'), true);
  e.destroy(); check('crop: gone', $('.ui-crop'), null);
  { const Worker = w.Worker; w.Worker = undefined; e = UI.crop($('#e'), { src: four, shape: 'square' }); await e.ready; e.edit = Object.assign(e.edit, { light: -50 });
    check('crop: without a worker the page does it', await pixels(await e.blob(), ...corners), ['128,0,0,255', '0,128,0,255', '0,0,128,255', '128,128,128,255']); e.destroy(); w.Worker = Worker; }

  let sent = 0;
  const answer = UI.crop.open({ src: four, onDone: () => { sent++; if (sent === 1) throw new Error('The server is asleep'); } });
  const done = () => $('.ui-crop-dialog__head .ui-btn--primary'); await until(() => !done().disabled); done().click(); await until(() => !$('.ui-crop-dialog__wrong').hidden);
  check('crop: the dialog stays when the upload fails, and says why', [$('.ui-crop-dialog').open, $('.ui-crop-dialog__wrong').textContent], [true, 'The server is asleep']);
  done().click(); const result = await answer; check('crop: ... and gives the result', [result.blob.type, result.edit.width, result.mask, $('.ui-crop-dialog')], ['image/png', 400, null, null]);
  { const left = UI.crop.open({ src: four }); await tick(60); $('.ui-crop-dialog').dispatchEvent(new w.Event('cancel', { cancelable: true })); check('crop: left', await left, null); }
  { const field = $('#f'), list = new w.DataTransfer(); let heard = 0; field.addEventListener('change', () => { heard++; });
    list.items.add(new w.File([await (await fetch(four.toDataURL('image/png'))).blob()], 'me.png', { type: 'image/png' })); field.files = list.files; field.dispatchEvent(new w.Event('change', { bubbles: true }));
    await until(() => done() && !done().disabled); const before = heard; done().click(); await until(() => heard); const b = await createImageBitmap(field.files[0]);
    check('crop: a file field holds the result', [before, heard, field.files[0].name, b.width, b.height], [0, 1, 'me.png', 20, 20]); }
};
