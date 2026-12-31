/* Checks of the parts stage and rigs. tests/runtime.html runs them after tests/parts-frames.js, with the same env.
   The numbers are the limits written down for the character: they are measured, not judged by eye. */
window.partsStage = async function (env) {
  'use strict';
  const { check, tick, load, real } = env;
  let w, d, UI, S;
  /* Where there is no canvas (jsdom) one is made up that takes every call and counts pictures. */
  const canvas = (win) => {
    if (real) return;
    win.Path2D = class {};
    win.HTMLCanvasElement.prototype.getContext = function () { return this.g = this.g || new Proxy({ log: [] }, { get: (o, k) => (k in o ? o[k] : (...a) => { if (win.breakDrawing && k === 'fill') throw new Error('broken'); o.log.push([k, a]); }), set: (o, k, v) => { o[k] = v; return true; } }); };
    win.Image = class { set src(v) { win.setTimeout(() => (/bad/.test(v) ? this.onerror() : this.onload())); this.naturalWidth = this.naturalHeight = 100; } };
  };
  const open = async (body, before, more = []) => { if (w && env.done) env.done(w); w = await load(body, { parts: ['stage', 'rigs', 'animals', 'scenes', 'layers', 'motion', 'lips', ...more], css: ['stage', 'motion'], before: (win) => { canvas(win); win.console.warn = () => {}; if (before) before(win); } }); d = w.document; UI = w.UIComponents; S = UI.stage; };
  const make = (o = {}) => S(d.getElementById('host'), Object.assign({ clock: 'manual', seed: 7, avatar: S.rigs.person }, o));
  const tiny = (more = {}) => Object.assign({ format: 'forge-rig', version: 1, size: [100, 100], palette: { k: 'black' }, parts: [{ id: 'head', art: { draw: [{ path: 'M10 10L90 10L50 90Z', fill: 'k' }] } }] }, more);
  const throws = (fn) => { try { fn(); return ''; } catch (e) { return e.message; } };

  /* ---- Level 0: the small contract. These lines may be added to, never changed. ---- */
  await open('<div id="host" style="width:200px"></div>');
  let loud = 0;
  const pic = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  let s = S.create(d.getElementById('host'), { avatar: pic, audio: () => loud, clock: 'manual' });
  check('stage 0: a picture is enough', [await s.ready, S.contract, d.querySelectorAll('#host > .ui-stage').length], [true, 1, 1]);
  s.step(100); check('stage 0: silence is waiting', s.el.dataset.uiState, 'idle');
  loud = .5; s.step(200); check('stage 0: sound is talking', s.el.dataset.uiState, 'talking');
  loud = 0; s.step(1500); check('stage 0: a pause for breath is still talking', s.el.dataset.uiState, 'talking');
  s.step(900); check('stage 0: two seconds of silence are waiting again', s.el.dataset.uiState, 'idle');
  check('stage 0: a picture has no lips and says so', [s.supports().lips, s.supports().rig], [false, true]);
  s.destroy(); check('stage 0: gone without a trace', d.getElementById('host').children.length, 0);

  /* Talked over: the player still sounds for a moment, and that is not a new reply. */
  s = S.create(d.getElementById('host'), { avatar: pic, audio: () => loud, clock: 'manual' }); await s.ready;
  const run = (ms, v) => { const seen = new Set(); loud = v; for (let t = 0; t < ms; t += 16) { s.step(16); seen.add(s.now.state); } return [...seen].join(); };
  run(200, .5); s.stop();
  check('stage: talked over, the rest of the old sound does not start it again', [run(100, .5), run(48, 0), run(120, .5)], ['idle', 'idle', 'idle']);
  check('stage: ... and sound after a silence does, at once', [run(160, 0), run(16, .5)], ['idle', 'talking']);
  s.stop(); run(300, 0); check('stage: ... also after a long one', run(16, .5), 'talking');
  s.stop(); loud = .5; s.level(.5); check('stage: ... and the app’s word ends the wait: a level', s.now.state, 'talking');
  s.stop(); s.state('auto'); check('stage: ... or auto', run(32, .5), 'talking');
  s.stop(); s.say({ visemes: [[0, 'aa']] }); check('stage: ... or what it is to say', run(32, .5), 'talking');
  s.stop(); s.audio(() => loud); check('stage: ... or another source of sound', run(32, .5), 'talking');
  run(2500, 0); s.stop(); check('stage: stop while it is silent holds nothing back', run(16, .5), 'talking');
  s.destroy(); loud = 0;

  /* ---- Level 1 and 2 ---- */
  s = make({ name: 'Juno' }); await s.ready;
  const heard = []; s.on('state', (e) => heard.push(e.state));
  check('stage: other words for a state, and a strange one waits', ['speaking', 'transcribing', 'tool', 'paused', 'nonsense'].map((x) => s.state(x)), ['talking', 'thinking', 'working', 'idle', 'idle']);
  check('stage: the app is told of each change once', heard, ['talking', 'thinking', 'working', 'idle']);
  s.state('thinking'); s.level(.8); s.step(100); check('stage: the word of the app beats the guess', s.now.state, 'thinking');
  s.state('auto'); s.level(.8); s.step(16); check('stage: auto gives the guess back', s.now.state, 'talking');
  check('stage: a screen reader hears who and what', /^Juno, ./.test(s.el.getAttribute('aria-label')), true);
  check('stage: moods and their other names', ['joy', 'angry', 'nope'].map((m) => s.mood(m)), ['happy', 'angry', 'neutral']);
  s.state('auto');
  s.say({ words: [{ text: 'hello', start: 0, end: 5000 }] }); s.step(4000); check('stage: a long word without any loudness is still talking', s.now.state, 'talking');
  s.step(3500); check('stage: and it stops by itself', s.now.state, 'idle');
  s.say({ visemes: [[0, 'aa']] }, () => 40); s.step(200); const wide = s.now.mouth; s.step(500); check('stage: when the player is stuck the mouth closes', [wide, s.now.mouth], ['open', 'closed']);
  s.stop(); check('stage: talked over, it stops at once', s.now.state, 'idle');
  s.play('nod'); check('stage: a clip that is not there is left out', [s.play('nod'), s.play('juggle')], [true, false]);
  let taps = 0, through = 0; s.on('tap', () => { taps++; }); d.body.addEventListener('click', () => { through++; }); s.el.click();
  check('stage: a tap is told and goes on to the button around it', [taps, through], [1, 1]);
  s.on('tap', () => { throw new Error('mine'); }); const err = w.console.error; w.console.error = () => {}; s.el.click(); w.console.error = err; check('stage: a fault in a listener stops nothing', taps, 2);
  s.level(NaN); s.look(NaN, Infinity); s.mood('happy', NaN); s.hear('x'); s.viseme({ aa: 'x' }); s.step(NaN); s.step(500);
  check('stage: numbers that are none do no harm', Object.values(s.step(16).ch).every(Number.isFinite), true);
  s.destroy(); s.destroy();

  /* ---- Packages: what is wrong ends at the still picture and is told once ---- */
  const wrong = async (avatar) => { const errors = [], x = make({ avatar: null, name: 'Moss' }); x.on('error', (e) => errors.push(e.where)); const ok = await x.avatar(avatar); x.step(200); x.state('talking'); x.step(100); const got = [ok, errors, x.now.still, x.el.dataset.uiState, x.el.querySelector('.ui-stage__letter').textContent]; x.destroy(); return got; };
  const calm = [false, ['avatar'], true, 'talking', 'M'];
  check('stage: a package that is none', await wrong({ hello: 1 }), calm);
  check('stage: a package from the future', await wrong(tiny({ version: 99 })), calm);
  check('stage: a package that cannot be loaded', await wrong('nowhere/at-all.json'), calm);
  check('stage: a package whose picture is broken', await wrong(tiny({ images: { a: 'bad.png' }, parts: [{ id: 'x', art: { image: 'a' } }] })), calm);
  check('stage: a package with a picture on another site', await wrong(tiny({ images: { a: 'https://example.com/a.png' } })), calm);
  check('stage: a script is no picture', /address|site/.test(throws(() => S.check(tiny({ images: { a: 'javascript:alert(1)' } })))), true);
  check('stage: no SVG inside a package', /site|address/.test(throws(() => S.check(tiny({ images: { a: 'data:image/svg+xml;base64,AAAA' } })))), true);
  const odd = S.check(tiny({ later: { a: 1 }, clips: { bad: 7, ok: { length: 100, tracks: { 'myapp.glow': [[0, 1]] }, unknown: 5 } }, parts: tiny().parts.concat([{ id: 'head' }, { id: 'a', parent: 'b', art: { draw: [] } }, { id: 'b', parent: 'a', art: { draw: [] } }, { id: 'c', parent: 'gone', moves: { breath: { x: 'far', rotate: 9999 } } }]) }));
  check('stage: a bad clip, a double part, a ring of parents and a lost one are put right', [Object.keys(odd.rig.clips), odd.rig.parts.map((p) => p.id), odd.rig.parts.filter((p) => p.parent).length, odd.rig.parts[3].moves.breath], [['ok'], ['head', 'a', 'b', 'c'], 1, { x: 0, rotate: 60 }]);
  check('stage: what it does not know is kept', [odd.rig.later, odd.rig.clips.ok.unknown, odd.notes.length >= 3], [{ a: 1 }, 5, true]);
  /* The first package ever written. It has to open in every later version: add a migration, do not change this. */
  const first = { format: 'forge-rig', version: 1, size: [10, 10], palette: { a: 'red' }, parts: [{ id: 'head', tags: ['head'], moves: { 'head.nod': { y: 1 } }, art: { rows: ['aa', 'aa'], at: [4, 4] } }, { id: 'mouth', parent: 'head', swap: { by: 'mouth' }, arts: { closed: { rows: ['a'] }, open: { rows: ['a', 'a'] } } }] };
  s = make({ avatar: first }); check('stage: a package of version 1 opens', [await s.ready, s.supports().lips], [true, true]); s.destroy();
  check('stage: the two ready ones have nothing to put right', Object.keys(S.rigs).map((k) => [k, S.check(S.rigs[k]).notes]).filter(([, n]) => n.length), []);
  {
    const b = make({ back: 'meadow', front: 'thinking' }), errs = []; b.on('error', (e) => errs.push(e.where)); await b.ready; await tick(20);
    const front = b.el.querySelector('[data-ui-layer="front"]'), back = b.el.querySelector('[data-ui-layer="back"]'); b.step(100);
    check('scenes: every ready one is sound', Object.keys(S.scenes).filter((k) => { try { return !S.checkScene(S.scenes[k]).parts.length; } catch (e) { return true; } }), []);
    check('scenes: one behind and one in front, the front only while it thinks', [!!back.querySelector('canvas'), front.hasAttribute('data-ui-off')], [true, true]);
    b.state('thinking'); check('scenes: the bubble shows while it thinks', front.hasAttribute('data-ui-off'), false);
    const own = d.createElement('video'); check('scenes: a video of the app', [await b.scene('front', own), front.firstChild === own], [true, true]);
    check('scenes: nothing', [await b.scene('front', null), front.hidden, front.children.length], [false, true, 0]);
    check('scenes: a bad one is left out and said, the character goes on', [await b.scene('back', { format: 'x' }), errs, back.hidden, b.now.still], [false, ['scene'], true, false]);
    const late = b.scene('back', 'night'); b.scene('back', null); check('scenes: a later wish wins', [await late, back.hidden], [false, true]);
    check('stage: one moment of a clip', [b.pose('nod', 100), b.pose({ length: 0 }, 1)], [!!S.sums.cleanClip && b.pose('nod', 100), false]);
    b.destroy();
  }
  {
    const M = UI.motion, e = M.edit(S.rigs.tortoise, 'wink'); let told = 0; e.on(() => told++);
    e.about({ length: 600 }); e.set('tracks', 'lids', 200, 1); check('motion: says what would jump', e.check().map((x) => x.key), ['lids', 'lids']);
    e.set('tracks', 'lids', 0, 0); e.set('tracks', 'lids', 600, 0); check('motion: and when it is right', [e.check().length, told], [0, 4]);
    e.hold(true); e.move('tracks', 'lids', 1, 210); e.move('tracks', 'lids', 1, 300); e.hold(false); check('motion: a drag is one step back', [e.clip.tracks.lids[1][0], e.undo(), e.clip.tracks.lids[1][0], e.redo(), e.clip.tracks.lids[1][0]], [300, true, 200, true, 300]);
    e.set('order', 'head', 100, 5); check('motion: something not let go', e.check().map((x) => x.kind), ['order']); e.set('order', 'head', 500, null); check('motion: let go', e.check().length, 0);
    e.about({ length: 400 }); check('motion: shorter moves the late points to the end', [e.clip.tracks.lids.map((k) => k[0]), e.clip.order.head.map((k) => k[0])], [[0, 300, 400], [100, 400]]);
    const f = e.file(); check('motion: the file says what it needs', [f.format, f.needs], ['forge-clip', { channels: ['lids'], tags: ['head'] }]);
    const got = M.apply(S.rigs.frog, Object.assign({}, f, { clip: Object.assign({}, f.clip, { hide: { shell: [[0, true], [100, false]] } }) })); check('motion: another character takes what it can', [!!got.rig.clips.wink, got.notes.length, Object.keys(got.rig.clips.wink.hide)], [true, 1, []]);
    check('motion: refuses what does not fit', [throws(() => M.apply(S.rigs.frog, { format: 'forge-clip', version: 1, name: 'a', clip: { length: 9, tracks: { nowhere: [[0, 1]] } } })) !== '', throws(() => M.apply(S.rigs.frog, { format: 'forge-clip', version: 2 })) !== '', throws(() => M.edit(S.rigs.frog, '__proto__')) !== ''], [true, true, true]);
    check('motion: fewer points that say the same', M.thin([[0, 0], [10, .1], [20, .2], [30, .3], [40, .1]]).map((p) => p[0]), [0, 30, 40]);
    check('motion: the tortoise is a clean example', M.edit(S.rigs.tortoise, 'tuckIn').check(), []);
    check('motion: every ready movement is clean', Object.keys(S.rigs).flatMap((k) => Object.keys(S.rigs[k].clips).filter((c) => M.edit(S.rigs[k], c).check().length).map((c) => k + ' ' + c)).concat(Object.keys(M.starters).filter((c) => M.edit(S.rigs.person, c).check().length)), []);
    let saved = null; const host = d.getElementById('host'), m = M(host, { rig: S.rigs.tortoise, clip: 'tuckIn', onSave: (x) => { saved = x; } }); await m.stage.ready;
    const dots = () => [...m.el.querySelectorAll('.ui-motion__dot')], n = dots().length; check('motion: a dot for each point', n, m.edit.rows().reduce((a, r) => a + r.keys.length, 0));
    dots()[1].click(); check('motion: a point can be chosen', [m.el.querySelectorAll('.ui-motion__dot[aria-pressed="true"]').length, !m.el.querySelector('.ui-motion__key').hidden], [1, true]);
    const press = (k) => d.activeElement.dispatchEvent(new w.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })), at = m.edit.rows()[0].keys[1][0]; dots()[1].focus(); press('ArrowRight'); check('motion: arrow keys move it and keep the focus', [m.edit.rows()[0].keys[1][0], d.activeElement.className], [at + 10, 'ui-motion__dot']);
    press('Delete'); check('motion: Delete takes it away, undo brings it back', [dots().length, m.edit.undo(), dots().length], [n - 1, true, n]);
    m.save(); check('motion: Save gives the character and the file', [!!saved.rig.clips.tuckIn, saved.file.name, saved.problems.length], [true, 'tuckIn', 0]);
    check('motion: a file that is none is said', [await m.open(new w.Blob(['{}'])), m.el.querySelector('.ui-motion__said').textContent !== ''], [false, true]);
    m.edit.name = 'second'; m.save(); check('motion: a second one keeps the first', [!!saved.rig.clips.tuckIn, !!saved.rig.clips.second], [true, true]);
    check('motion: an opened file is one step back', [await m.open(new w.Blob([JSON.stringify({ format: 'forge-clip', version: 1, name: 'third', clip: { length: 500, trigger: { state: 5 }, tracks: { lids: [[0, 0], [250, 1], [500, 0]] } } })])), m.edit.name, m.edit.undo(), m.edit.name], [true, 'third', true, 'second']);
    dots()[1].focus(); press('Delete'); m.el.querySelector('[id$="-less-0"]').focus(); m.el.querySelector('[id$="-less-0"]').click(); const n2 = m.edit.rows().length; d.activeElement.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true })); check('motion: Ctrl+Z works after a row is gone', m.edit.rows().length, n2 + 1);
    { const l = M.edit(S.rigs.person, 'long'); l.about({ length: 60000 }); l.record('lids', Array.from({ length: 3000 }, (_, i) => [i * 20, i % 2 ? .4 + (i % 7) / 20 : 0])); const k = l.clip.tracks.lids; check('motion: a long recording keeps its end', [k.length <= 400, k[k.length - 1][0]], [true, 59980]); }
    { const line = m.el.querySelector('.ui-motion__time'), to = Math.floor(+line.max / 20) * 10; m.el.querySelector('[id$="-record"]').click(); line.value = to; line.dispatchEvent(new w.Event('input')); check('motion: a press on the time line while it records stops it, and goes there', [+line.value, m.el.querySelector('[id$="-record"]').getAttribute('aria-pressed')], [to, 'false']); }
    m.destroy(); check('motion: gone without a trace', host.children.length, 0);
  }
  /* One take for several sliders, and the sounds of marks. */
  {
    const M = UI.motion, rang = [], host = d.getElementById('host');
    const m = M(host, { rig: S.rigs.person, clip: 'mine', sounds: { ding: () => rang.push(Math.round(+m.el.querySelector('.ui-motion__time').value)) } }); await m.stage.ready;
    m.edit.about({ length: 600 }); for (const k of ['head.nod', 'head.turn', 'lids']) { m.edit.set('tracks', k, 0, .2); m.edit.set('tracks', k, 600, .2); }
    const rec = () => m.el.querySelector('[id$="-record"]'), slider = (n) => m.el.querySelectorAll('.ui-motion__desk input')[n], before = JSON.stringify(m.edit.clip);
    const move = (n, v) => { slider(n).value = v; slider(n).dispatchEvent(new w.Event('input', { bubbles: true })); }, touch = (n, type) => slider(n).dispatchEvent(new w.PointerEvent(type, { bubbles: true, pointerType: 'touch' }));
    // By the time line and not the clock: some engines draw only a few times a second in a test.
    const past = async (ms) => { for (let i = 0; i < 200 && +m.el.querySelector('.ui-motion__time').value < ms; i++) await tick(10); };
    rec().click();
    check('record: the rows take no hand while they are not drawn', [m.el.querySelector('.ui-motion__rows').inert, m.el.querySelector('.ui-motion__key').inert], [true, true]);
    check('record: a slider for each moving row, and it says it is on', [m.el.querySelectorAll('.ui-motion__desk input').length, rec().getAttribute('aria-pressed')], [3, 'true']);
    touch(0, 'pointerdown'); touch(1, 'pointerdown'); move(0, 1); move(1, -1); await past(100); touch(0, 'pointerup'); touch(1, 'pointerup');
    slider(0).focus(); await past(250); move(0, -.5); await tick(100); slider(1).focus(); await tick(700); rec().click();
    const t = m.edit.clip.tracks, has = (k, v) => t[k].some((p) => p[1] === v);
    check('record: two at once and one after the other are recorded, the untouched row stays', [has('head.nod', 1), has('head.turn', -1), has('head.nod', -.5), t.lids], [true, true, true, [[0, .2], [600, .2]]]);
    check('record: off again, and the whole take is one step back', [m.el.querySelector('.ui-motion__desk').hidden, rec().getAttribute('aria-pressed'), m.edit.undo(), JSON.stringify(m.edit.clip) === before], [true, 'false', true, true]);
    rec().click(); touch(0, 'pointerdown'); move(0, .75); touch(0, 'pointerup'); rec().click(); const quick = m.edit.clip.tracks['head.nod'].some((p) => p[1] === .75); m.edit.undo(); check('record: a movement shorter than a drawing is kept', quick, true);
    rec().click(); rec().dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    check('record: Escape ends it, and a take that touched nothing is no step', [rec().getAttribute('aria-pressed'), JSON.stringify(m.edit.clip) === before], ['false', true]);
    const add = m.el.querySelector('[id$="-add"]'); m.show(200); add.value = 'marks:'; m.el.querySelector('[id$="-add-go"]').click();
    const names = m.el.querySelector('[id$="-sound"]');
    check('sounds: a mark is made with a name that can be chosen', [m.edit.clip.marks, names && [...names.options].map((x) => x.value)], [[[200, 'ding']], ['', 'ding']]);
    m.show(0); m.show(500); check('sounds: none while the time is dragged', rang, []);
    m.show(0); m.play(); await past(230); m.pause(); const once = rang.length; await tick(700); check('sounds: the preview plays it at its moment, none after pause', [once, rang.length], [1, 1]);
    m.destroy();
  }
  check('stage: thirteen characters in all', Object.keys(S.rigs).length, 13);
  for (const k of Object.keys(S.rigs)) {
    const one = make({ avatar: S.rigs[k] }), seen = new Set(), errs = []; one.on('error', (e) => errs.push(e)); await one.ready; one.step(500);
    for (const v of ['aa', 'O', 'E', 'PP', 'sil']) { for (let i = 0; i < 6; i++) { one.viseme(v); one.step(50); } seen.add(one.now.mouth); }
    one.state('auto'); one.step(3000); const plays = Object.keys(S.rigs[k].clips).every((c) => one.play(c) !== false); one.step(6000);
    check('stage: ' + k + ' talks, plays its own movements and rests', [seen.size > 2, plays, errs.length], [true, true, 0]); one.destroy();
  }
  s = make(); await s.ready; const quick = [s.avatar(tiny({ name: 'one' })), s.avatar(tiny({ name: 'two' }))]; await Promise.all(quick); s.step(16);
  check('stage: of two in a hurry the last one stays', [await quick[0], await quick[1], s.el.getAttribute('aria-label')], [false, true, 'two']); s.destroy();
  if (!real) {
    s = make(); await s.ready; const faults = []; s.on('error', (e) => faults.push(e.where)); w.breakDrawing = true; s.step(400); s.step(400); s.step(400); s.step(400); w.breakDrawing = false;
    check('stage: three drawing faults in a row end at the still picture, told once', [faults, s.now.still], [['drawing'], true]); s.destroy();
  }

  /* ---- How it moves, measured over long times ---- */
  const M = S.sums.mind, dt = 1 / 60;
  const runs = [1, 2, 3].map((seed) => {
    const m = M({ seed, personality: { sleep: false } }), holds = [], moves = []; let last = '', still = 0, count = 0, since = 0, from = 0;
    for (let i = 0; i < 60 * 180; i++) { const c = m.step(dt).ch, now = [c['head.turn'], c['body.lean']].map((v) => v.toFixed(4)).join(); if (now === last) { still++; since++; if (from) { moves.push(from * dt); from = 0; } } else { if (since > 5) holds.push(since * dt); since = 0; from++; } last = now; count++; }
    return { share: still / count, holds, moves };
  });
  check('stage: it holds still at least half of the time', runs.map((r) => r.share >= .5), [true, true, true]);
  check('stage: a change of pose is quick', runs.map((r) => { const l = r.moves.slice().sort((a, b) => a - b); return l[floorOf(l.length * .5)] <= .62; }), [true, true, true]);
  function floorOf(n) { return Math.floor(n); }
  const sn = S.sums.snap; let low = 0, high = 0; for (let k = 0; k <= 1; k += .01) { low = Math.min(low, sn(k)); high = Math.max(high, sn(k)); }
  check('stage: a small dip before, a small overshoot after', [low <= -.04 && low >= -.06, high >= 1.04 && high <= 1.09, sn(0), sn(1), S.feel.snap[1] <= .3, S.feel.hold[0] >= 2], [true, true, 0, 1, true, true]);
  const same = (seed) => { const m = M({ seed }); let t = ''; for (let i = 0; i < 1200; i++) { const c = m.step(dt).ch; if (i % 100 === 0) t += c['head.turn'].toFixed(3); } return t; };
  check('stage: the same seed is the same film, another is another', [same(4) === same(4), same(4) === same(5)], [true, false]);

  const talk = (level, sec, more = {}) => { const m = M(Object.assign({ seed: 3 }, more)); m.state('talking'); const list = []; let at = 0, was = 'closed', len = 0; for (; at < sec; at += dt) { m.level(level(at)); m.step(dt); if (m.now.mouth !== was) { list.push([was, len, at]); was = m.now.mouth; len = 0; } len += dt; } return { list, m }; };
  const speech = (x) => Math.max(0, .35 + .35 * Math.sin(x * 23) + .2 * Math.sin(x * 61)) * (Math.sin(x * 1.3) > -.8 ? 1 : 0);
  const said = talk(speech, 30);
  check('stage: the mouth is busy but never flickers', [said.list.length > 60, said.list.slice(1).every((x) => x[1] >= .083 - 1e-3)], [true, true]);
  const off = talk((x) => (x < 1 ? speech(x) : 0), 2), lastMove = off.list[off.list.length - 1];
  check('stage: it closes within 150 ms of silence', [off.m.now.mouth, lastMove[2] - 1 <= .15 + dt], ['closed', true]);
  const quietVoice = talk((x) => speech(x) * .12, 10); check('stage: a quiet voice opens it too', quietVoice.list.length > 15, true);
  const hiss = talk(() => .004, 5); check('stage: the hiss of a line does not', hiss.list.length, 0);
  let clock = 0; const timed = M({ seed: 1 }); timed.state('talking'); timed.say({ visemes: [[0, 'sil'], [500, 'aa'], [700, 'O'], [900, 'sil']] }, () => clock); let seen = {};
  for (; clock < 1100; clock += 1000 / 60) { timed.step(dt); if (!(timed.now.mouth in seen) || timed.now.mouth === 'closed') seen[timed.now.mouth] = clock; }
  check('stage: given timings are kept to 45 ms', [Math.abs(seen.open - 500) <= 45, Math.abs(seen.round - 700) <= 45], [true, true]);

  const idle = (o, sec) => { const m = M(Object.assign({ seed: 9 }, o)), saw = []; if (o.state) m.state(o.state); for (let i = 0; i < sec * 20; i++) { m.step(.05); const n = m.now.idle || m.now.state; if (saw[saw.length - 1] !== n) saw.push(n); } return { m, saw }; };
  const long = idle({}, 900); check('stage: left alone it gets bored, drowsy and falls asleep in that order', ['bored', 'drowsy', 'asleep'].map((x) => long.saw.indexOf(x)).every((x, i, l) => x > 0 && (!i || x > l[i - 1])), true);
  long.m.poke(); long.m.step(.1); const woke = long.m.now.idle; long.m.step(.5); long.m.step(.5); long.m.step(.5); check('stage: a touch wakes it, by way of waking', [woke, long.m.now.idle], ['waking', 'attentive']);
  check('stage: at work it is never bored', idle({ state: 'working' }, 900).saw, ['working']);
  check('stage: one that may not sleep does not', idle({ personality: { sleep: false } }, 900).saw.some((x) => x === 'asleep' || x === 'drowsy'), false);
  check('stage: a mood the package does not allow is neutral', [M({ moods: ['happy'] }).mood('angry'), M({ moods: ['happy'] }).mood('happy')], ['neutral', 'happy']);
  const quietOne = M({ still: true, seed: 2 }), a0 = JSON.stringify(quietOne.step(.1).ch); for (let i = 0; i < 400; i++) quietOne.step(.1); check('stage: with less motion it keeps one pose', JSON.stringify(quietOne.step(.1).ch) === a0, true);
  let blinks = 0, shut = false; const bl = M({ seed: 5, personality: { sleep: false } }); for (let i = 0; i < 60 * 60; i++) { const v = bl.step(dt).ch.lids; if (v > .95 && !shut) { blinks++; shut = true; } else if (v < .5) shut = false; } check('stage: it blinks 10 to 35 times a minute', [blinks, blinks >= 10 && blinks <= 35][1], true);

  /* ---- Mouth shapes from the sound itself ---- */
  const wire = () => { const n = { context: { state: 'running', currentTime: 0 }, out: new Set(), connect(x) { n.out.add(x); }, disconnect(x) { if (x) n.out.delete(x); else n.out.clear(); } }; return n; };
  const lane = (value) => { const src = wire(), a = { fftSize: 0, getFloatTimeDomainData(b) { b.fill(lane.loud); } }; src.context.createAnalyser = () => Object.assign(a, { context: src.context, connect() {}, disconnect() {} }); lane.loud = value; return src; };
  const log = []; let answer = 'round'; const reader = { open(n) { log.push(n.context ? 'open' : 'none'); }, read() { log.push('read'); if (answer === 'throw') throw new Error('gone'); return answer; }, close() { log.push('close'); } };
  s = make({ audio: lane(.3), lips: reader }); await s.ready; s.step(300); check('stage: a reader is given the sound and its shape is used', [log[0], s.now.mouth], ['open', 'round']);
  answer = null; s.step(600); check('stage: when the reader does not know, loudness goes on', s.now.mouth !== 'closed', true);
  answer = 'aa'; s.step(100); lane.loud = 0; s.step(400); check('stage: silence closes the mouth, whatever the reader says last', s.now.mouth, 'closed');
  lane.loud = .3; answer = 'U'; s.state('thinking'); s.step(300); check('stage: a reader does not move the mouth while it thinks', s.now.state === 'thinking' && s.now.mouth !== 'round', true);
  s.state('auto'); answer = 'E'; s.say({ visemes: [[0, 'O']] }, () => 40); s.step(200); check('stage: timings come before the reader', s.now.mouth, 'round'); s.stop();
  answer = 'aa'; for (let i = 0; i < 10; i++) { s.viseme('O'); s.step(30); } check('stage: a shape the app gives comes before the reader', s.now.mouth, 'round');
  answer = 0; s.step(600); check('stage: a silence given as a number closes the mouth', s.now.mouth, 'closed'); answer = 'aa'; s.step(300);
  answer = 'throw'; s.step(300); const reads = log.length; answer = 'U'; s.step(600); check('stage: a reader that throws is let go and it talks on', [log.length === reads, log[log.length - 1], s.now.state], [true, 'close', 'talking']);
  log.length = 0; answer = 'aa'; s.lips(reader); s.step(50); s.audio(null); s.step(50); check('stage: the reader is told when the sound is gone', [log[0], log[log.length - 1]], ['open', 'close']);
  s.audio(lane(.3)); s.step(50); s.destroy(); check('stage: and when the character is', log[log.length - 1], 'close');
  log.length = 0; const quiet = lane(0); s = make({ audio: quiet, lips: reader }); await s.ready; s.step(400); check('stage: nothing is opened before the first word', log, []); s.destroy();
  log.length = 0; s = make({ avatar: pic, audio: lane(.3), lips: reader }); await s.ready; s.step(200); check('stage: a picture without lips asks no reader', log, []); s.destroy();
  const held = lane(.3); s = make({ audio: held }); await s.ready; s.step(300); held.context.state = 'suspended'; s.step(400); check('stage: a sound that is held keeps no mouth open', s.now.mouth, 'closed'); held.context.state = 'running'; s.step(300); held.context.state = 'closed'; s.step(400); check('stage: nor one that has ended', s.now.mouth, 'closed'); s.destroy();

  /* The part lips, with a library made up for it. */
  const L = UI.lips; check('lips: it does not start without the address', /from/.test(throws(() => L())), true);
  const heads = []; let loads = 0, adds = 0, models = 0, fails = '';
  class Head { constructor(ctx) { this.context = ctx; this.visemeActive = -1; this.say = ''; heads.push(this); } async loadModel(u) { models++; if (fails === 'model') throw new Error(u); } update() { if (this.say && this.onvalue) { this.onvalue('viseme_' + this.say, .65); this.onvalue('viseme_sil', .1); } } }
  const loadWas = L.load; L.load = async (u) => { loads++; if (fails === 'load') throw new Error('no file ' + u); return { HeadAudio: Head }; };
  const nodeWas = w.AudioWorkletNode; w.AudioWorkletNode = w.AudioWorkletNode || class {};
  const voice = (more) => { const n = wire(); n.context.audioWorklet = { addModule: async () => { adds++; } }; return Object.assign(n, more); };
  const one = voice(); let lip = L({ from: '/lib/headaudio' }); lip.open(one); check('lips: ready, connected and on', [await lip.ready, lip.on, one.out.size, loads, adds, models], [true, true, 1, 1, 1, 1]);
  heads[0].say = 'O'; const o1 = lip.read(.016); heads[0].say = ''; const o2 = lip.read(.016); lip.read(.2); check('lips: a shape, then a short pause, then it does not know', [o1, o2, lip.read(.016)], ['O', 'sil', null]);
  lip.close(); check('lips: let go it is disconnected', [lip.on, one.out.size, lip.read(.016)], [false, 0, null]);
  lip.open(one); await lip.ready; check('lips: the next sound uses the same listener', [heads.length, loads, adds], [1, 1, 1]);
  lip.open(one); lip.close(); await tick(5); check('lips: closed while it was getting ready it stays off', [lip.on, one.out.size], [false, 0]);
  lip.open(one); await lip.ready; heads[0].onprocessorerror(); check('lips: a listener that stops is told and let go', [lip.on, lip.why !== '', one.out.size], [false, true, 0]);
  lip = L({ from: '/lib/headaudio' }); const plainNode = wire(); lip.open(plainNode); check('lips: without https it says so and stays off', [await lip.ready, /https/.test(lip.why), lip.read(.016)], [false, true, null]);
  fails = 'load'; loads = 0; lip = L({ from: '/other/' }); lip.open(one); await lip.ready; const bad1 = loads; lip.open(one); await lip.ready; lip.open(one); await lip.ready; check('lips: a file that is missing is tried twice, no more', [bad1, loads, lip.on], [1, 2, false]);
  fails = 'load'; loads = 0; lip = L({ from: '/third/' }); lip.open(one); await lip.ready; fails = ''; lip.open(one); check('lips: a file that comes the second time is used', await lip.ready, true); lip.close();
  const far = voice(); models = 0; heads.length = 0; fails = 'model'; lip = L({ from: '/third/' }); lip.open(far); await lip.ready; fails = ''; lip.read(1); const early = lip.on; lip.read(2.1); check('lips: the second try comes by itself, with the same listener', [early, await lip.ready, lip.on, models, heads.length], [false, true, true, 2, 1]);
  heads[0].say = 'aa'; far.context.state = 'suspended'; const hush = lip.read(.016); far.context.state = 'running'; check('lips: while the sound is held it does not know', [hush, lip.read(.016)], [null, 'aa']);
  lip.close(); heads[0].onprocessorerror(); lip.open(far); await lip.ready; check('lips: a listener that died while it waited is not used again', [heads.length, lip.on], [2, true]); lip.close();
  const clockWas = w.performance.now; let nowMs = 1000; w.performance.now = () => nowMs; const pace = (rate, sec) => { for (let i = 0; i < sec * 20; i++) { nowMs += 50; one.context.currentTime += .05 * rate; lip.read(.05); } };
  lip = L({ from: '/third/' }); lip.open(one); await lip.ready; pace(1, 6); const fine = lip.on; pace(.7, 6); check('lips: audio that falls behind turns it off, audio in time does not', [fine, lip.on, /slow/.test(lip.why)], [true, false, true]);
  w.performance.now = clockWas; L.load = loadWas; if (nodeWas) w.AudioWorkletNode = nodeWas; else delete w.AudioWorkletNode;
  if (real) {
    /* The library itself, in this browser: a made-up "ah" goes in, a name the stage knows comes out. */
    const rate = 48000, ctx = new w.OfflineAudioContext(1, rate * 6, rate), buf = ctx.createBuffer(1, rate * 6, rate), data = buf.getChannelData(0); for (let i = 0; i < data.length; i += 369) data[i] = 1;
    const src = ctx.createBufferSource(); src.buffer = buf; let end = src; [[750, 9], [1200, 13], [2500, 20]].forEach(([f, q]) => { const b = ctx.createBiquadFilter(); b.type = 'peaking'; b.frequency.value = f; b.Q.value = q; b.gain.value = 24; end.connect(b); end = b; }); const g = ctx.createGain(); g.gain.value = .5; end.connect(g);
    lip = L({ from: new URL('../vendor/headaudio/', location.href).href }); lip.open(g); const up = await lip.ready;
    // WebKit hands nothing over from a sound that is only worked out unless the working out stops now and then. Firefox cannot stop it, and needs not.
    if (ctx.suspend) for (let at = .5; at < 6; at += .5) ctx.suspend(at).then(() => tick(50)).then(() => ctx.resume());
    src.start(); await ctx.startRendering(); let got = null; for (let i = 0; i < 120 && !got; i++) { await tick(50); const x = lip.read(.016); if (x && x !== 'sil') got = x; }
    check('lips: the real library loads, listens and answers' + ` (${got}, ${lip.why})`, [up, S.visemes.includes(got)], [true, true]); lip.close();
  }

  {
    const said = [];
    await load('<div></div>', { parts: ['layers', 'stage', 'lips', 'rigs', 'animals', 'scenes'], css: ['stage'], before: (win) => { const warn = win.console.warn; win.console.warn = (...a) => { said.push(a.join(' ')); warn.apply(win.console, a); }; } });
    check('parts without a stylesheet: loading them warns of none missing', said.filter((x) => /ThemeForge/.test(x)), []);
  }

  /* ---- Talking without sound: text as it arrives ---- */
  {
    const P = S.sums.pacer, texts = (l) => l.map((x) => x.text), all = (chunks, o) => { const p = P(o); return chunks.flatMap((c) => p.add(c, 0)).concat(p.end(0)); };
    const p = P(); check('read: a word cut in two waits for its end', [p.add('Hel', 0), texts(p.add('lo   ', 0)), p.add('  wor', 0), texts(p.add('ld', 0)), texts(p.end(0))], [[], ['Hello'], [], [], ['world']]);
    const table = [
      ['Japanese needs no space', ['こんにちは。元気'], ['こ', 'ん', 'に', 'ち', 'は', '元', '気']],
      ['a pair cut in half', ['\ud842', '\udfb7野家'], ['𠮷', '野', '家']],
      ['Thai marks are no beat of their own', ['กี่'], ['ก']],
      ['Hangul waits for its space', ['안녕 하세', '요'], ['안녕', '하세요']],
      ['numbers are words', ['1,234 and 5.5'], ['1,234', 'and', '5.5']],
      ['marks and emoji are not', ['** — > # 🎉 👩‍👩‍👧 ...'], []],
      ['Latin inside Japanese', ['GPUを使う'], ['GPU', 'を', '使', 'う']]];
    check('read: what makes a word', table.map(([n, c]) => [n, texts(all(c, { behind: Infinity }))]), table.map(([n, , want]) => [n, want]));
    const gaps = (t) => { const l = all([t], { behind: Infinity }); return l.slice(1).map((x, i) => Math.round(x.start - l[i].start)); };
    check('read: longer words take longer, stops pause, a line end too', gaps('one two, three. four\nfive! six؟ seven、eight'), [240, 480, 900, 820, 820, 740, 640]);
    check('read: a Japanese full stop pauses', gaps('あ。い、う'), [700, 440]);
    const url = all(['https://example.org/a/very/long/path/that/goes/on/and/on?with=a&query=' + 'x'.repeat(900) + ' next'], { behind: Infinity });
    check('read: a URL does not hold it up', [url.length, url[1].start], [2, 1200]);
    const fast = 'word '.repeat(100), capped = all([fast]), slow = P();
    check('read: a fast stream is skimmed', [capped.length, capped.at(-1).start <= 3000, all([fast], { behind: Infinity }).length, all([fast], { behind: 1000 }).length], [10, true, 100, 4]);
    check('read: a slow one is spoken as it comes, at the pace asked for', [slow.add('one ', 0)[0].start, slow.add('two ', 5000)[0].start, P({ pace: 5 }).add('words ', 0)[0].end], [0, 5000, 170]);
    check('read: a number opens the mouth', S.sums.plan({ words: all(['2026']) }).some((k) => k[1] !== 'closed'), true);
    const m = S.sums.mind({ seed: 3 }); m.state('talking'); m.feed([{ text: 'hello', start: 0, end: 340 }]); m.step(.1); const before = JSON.stringify(m.talk.script.keys); m.feed([{ text: 'you', start: 300, end: 600 }]);
    check('read: more words leave the one being spoken alone', [JSON.stringify(m.talk.script.keys.slice(0, JSON.parse(before).length)) === before, m.talk.script.keys.at(-1)[0]], [true, 700]);
    for (let i = 0; i < 600; i++) { m.feed([{ text: 'word', start: 100, end: 180 }]); m.step(.1); }
    check('read: what was spoken is thrown away', m.talk.script.keys.length < 60, true);

    s = make(); await s.ready; let voice = s.read(); const run = (ms) => { const mouths = new Set(); for (let t = 0; t < ms; t += 16) { s.step(16); mouths.add(s.now.mouth); } return mouths.size; };
    voice.add('Hel'); run(100); const before1 = s.now.state; voice.add('lo there my friend, how are '); const moved = run(600);
    check('read: it talks while the text comes', [before1, s.now.state, moved > 2], ['idle', 'talking', true]);
    voice.add('you'); voice.end(); voice.add(' and more '); run(6000); check('read: after the end it says the rest and goes idle', [s.now.state, s.now.mouth === 'closed' || s.now.mouth === 'smile'], ['idle', true]);
    voice = s.read(); voice.add('one '); run(3000); const gap = s.now.state; voice.add('two '); check('read: a gap lets it rest, the next piece starts it again', [gap, s.now.state], ['idle', 'talking']);
    voice.add('three four five six seven eight '); run(100); voice.stop(); voice.add('nine ten '); voice.end(); run(100); check('read: stop ends it at once', [s.now.state, run(1500)], ['idle', 1]);
    const long = 'one two three four five six ';
    voice = s.read(); voice.add(long); s.stop(); voice.add(long); run(100); check('read: the stage’s stop ends it too', [s.now.state, run(800)], ['idle', 1]);
    voice = s.read(); voice.add(long); s.say({ visemes: [[0, 'O'], [800, 'O']] }); voice.add(long); voice.stop(); run(300); check('read: a say takes over, and the old voice leaves it alone', s.now.mouth, 'round');
    s.stop(); voice = s.read(); voice.add(long); const next = s.read(); voice.add(long); run(100); check('read: the next read ends the one before', run(500), 1); next.add('yes '); check('read: ... and speaks itself', run(400) > 1, true);
    s.state('thinking'); voice = s.read(); voice.add(long); const said = run(600); check('read: a state the app set stays', [s.now.state, said > 1], ['thinking', true]); s.state('auto');
    voice = s.read(); voice.add(long + long); run(200); await s.avatar(S.rigs.frog); voice.add(long); check('read: another character carries on', [s.now.state, run(600) > 1], ['talking', true]);
    s.destroy(); voice.add(long); voice.end(); voice.stop();
    d.documentElement.dataset.motion = 'reduce'; s = make(); await s.ready; voice = s.read(); voice.add(long); const calm = run(600), pose = s.now.state; voice.end(); run(8000);
    check('read: with less motion a still talking pose, then idle', [calm, pose, s.now.state], [1, 'talking', 'idle']); s.destroy(); delete d.documentElement.dataset.motion;
  }

  /* ---- A character that follows a waiting line ---- */
  {
    await open('<div id="host" style="width:200px"></div><div id="w"></div><div id="c"></div>', null, ['waits', 'chat']);
    const host = d.getElementById('w'), wt = (state) => UI.wait(host, { state }); s = make(); await s.ready;
    const run = (ms) => { const mouths = new Set(); for (let t = 0; t < ms; t += 16) { s.step(16); mouths.add(s.now.mouth); } return mouths.size; };
    let a = wt('thinking'), off = s.follow(a); const got = [s.now.state]; for (const st of ['queued', 'model', 'tool', 'drafting', 'listening', 'connecting', 'someday']) { a.set({ state: st }); got.push(s.now.state); }
    check('follow: each state of a wait has its pose', got, ['thinking', 'idle', 'thinking', 'working', 'talking', 'listening', 'thinking', 'working']);
    a.set({ state: 'thinking' }); run(5000); check('follow: it stays while the wait does', s.now.state, 'thinking');
    a.fail(); const bad = s.now.state; run(3500); const still4 = s.now.state; run(1000); check('follow: a failure shows for about 4 s, then it rests', [bad, still4, s.now.state], ['error', 'error', 'idle']);
    a.set({ state: 'thinking' }); a.fail(); run(500); a.set({ state: 'loading' }); run(5000); check('follow: a retry ends the error early', s.now.state, 'working');
    a.fail(); a.done(); const kept = s.now.state; run(4500); check('follow: ended just after failing, the error keeps its time', [kept, s.now.state], ['error', 'idle']);
    a = wt('thinking'); s.follow(a); let voice = s.read(); voice.add('Here it comes, slowly, '); const talks = s.now.state; const moved = run(500);
    check('follow: words win over thinking', [talks, moved > 1], ['talking', true]); a.set({ state: 'tool' }); check('follow: ... until the wait changes', s.now.state, 'working');
    voice = s.read(); voice.add('and here is the rest of it '); a.done(); const on = s.now.state; check('follow: the end does not cut off what is being said', [on, run(600) > 1], ['talking', true]); voice.end(); run(8000); check('follow: ... and then it rests', s.now.state, 'idle');
    a = wt('tool'); s.follow(a); a.done(); check('follow: an end with nothing to say rests at once', s.now.state, 'idle');
    a = wt('thinking'); s.follow(a); s.state('listening'); voice = s.read(); voice.add('hello there '); const mine = s.now.state; a.set({ state: 'tool' }); check('follow: the app’s own state holds until the wait changes', [mine, s.now.state], ['listening', 'working']); voice.stop(); a.destroy();
    a = wt('thinking'); const b = wt('tool'); off = s.follow(a); s.follow(b); a.set({ state: 'listening' }); const one = s.now.state; off(); const late = s.now.state; s.follow(b)(); const freed = s.now.state; b.set({ state: 'drafting' });
    check('follow: one wait at a time, and off lets go', [one, late, freed, s.now.state], ['working', 'working', 'idle', 'idle']); s.follow(b); s.follow(null); b.set({ state: 'tool' }); check('follow: null lets go too', s.now.state, 'idle'); a.destroy(); b.destroy();
    a = wt('tool'); s.follow(a, { tool: 'thinking', queued: null, reading: (e) => (e.phase === 'quiet' ? 'listening' : 'idle') }); const m1 = s.now.state; a.set({ state: 'queued' }); const m2 = s.now.state; a.set({ state: 'reading' });
    check('follow: a map changes entries, null leaves it, a function decides', [m1, m2, s.now.state, S.follows.tool], ['thinking', 'thinking', 'listening', 'working']); a.destroy();
    let asked = 0; s.follow({ state: 'drafting', phase: 'short', on: () => () => asked++ }); check('follow: needs only on, state and phase', s.now.state, 'talking'); s.destroy(); check('follow: destroy lets go', asked, 2);
    /* The whole way in a chat app. */
    s = make(); await s.ready; const chat = UI.chat(d.getElementById('c')), reply = chat.add().wait('thinking'); s.follow(reply.waiting); voice = s.read(); const seen = [s.now.state]; run(1000);
    for (const piece of ['Hel', 'lo, this is the ', 'answer you asked ', 'for. ']) { voice.add(piece); reply.append(piece); run(100); seen.push(s.now.state); }
    voice.end(); reply.done(); seen.push(s.now.state); run(9000); seen.push(s.now.state);
    check('follow: a chat reply, thinking, talking, resting, and nothing between', seen, ['thinking', 'talking', 'talking', 'talking', 'talking', 'talking', 'idle']);
    const lost = chat.add().wait('thinking'); s.follow(lost.waiting); lost.fail('No answer'); const sad = s.now.state; run(4500); check('follow: a chat reply that fails shows it for a moment', [sad, s.now.state], ['error', 'idle']);
    lost.wait({ state: 'thinking', cancel: true, onCancel() {} }); lost.waiting.el.querySelector('.ui-btn--ghost').click(); lost.wait('tool'); check('chat: a wait that was cancelled makes room for the next', lost.waiting && lost.waiting.state, 'tool');
    a = wt('thinking'); a.done(); s.follow(a); check('follow: a wait that is over is not followed', s.now.state, 'idle');
    a = wt('thinking'); s.follow(a, { queued: null, tool: null }); a.fail(); a.set({ state: 'queued' }); check('follow: null does not freeze a failure', s.now.state, 'idle');
    a.set({ state: 'thinking' }); a.set({ state: 'tool' }); s.read().add('now it '); check('follow: ... nor hold back words', s.now.state, 'talking'); a.done(); s.stop();
    a = wt('thinking'); s.follow(a); a.fail(); a.done(); s.read().add('a new reply '); check('follow: words end a failure', s.now.state, 'talking'); s.stop();
    a = wt('drafting'); s.follow(a); voice = s.read(); voice.add('one two three four five six seven eight'); a.set({ state: 'tool' }); a.done(); voice.end(); check('read: after a cut the last word does not wait for what was dropped', run(300) > 1, true); s.stop();
    voice = s.read(); voice.add(undefined); voice.add(null); voice.end(); check('read: nothing is no word', s.now.state, 'idle');
    const said = []; s.on('state', (e) => said.push(e.state)); s.destroy(); a = wt('thinking'); s.follow(a); s.read().add('hello there '); check('follow, read: nothing after destroy', said, []); a.destroy(); chat.destroy();
  }

  /* ---- Several waiting lines at once ---- */
  {
    await open('<div id="w"></div><div id="c"></div>', null, ['waits', 'chat']);
    const chat = UI.chat(d.getElementById('c')), reply = chat.add(), other = chat.add().wait('tool');
    const lines = () => [...reply.el.querySelectorAll('.ui-wait__mark')].map((m) => m.dataset.uiMark).join(' ');
    reply.wait({ id: 'a', state: 'searching' }).wait('thinking').wait({ id: 2, state: 'tool' }).wait({ id: 'a', state: 'reading' });
    check('lines: one for each id and one without, in their order, changed in place', [lines(), reply.waiting.state], ['reading thinking tool', 'thinking']);
    reply.append('Here '); check('lines: the first words end only the one without a name; the newest is waiting', [lines(), reply.waiting.state, reply.open], ['reading tool', 'tool', true]);
    reply.wait({ id: 'a', state: 'done' }); check('lines: done ends that one', [lines(), other.waiting.state], ['tool', 'tool']);
    await tick(500); check('lines: the room it had is gone', reply.waiting.el.parentNode.children.length, 1);
    reply.wait({ id: 'b', state: 'loading', cancel: true, onCancel() {} }); reply.waiting.el.querySelector('.ui-btn--ghost').click();
    check('lines: a cancelled one is gone from waiting', [lines(), reply.waiting.state], ['tool', 'tool']);
    reply.done(); reply.wait({ id: 2, state: 'done' }).wait({ id: 'never', state: 'done' });
    check('lines: done() ends all, and ending what is not there starts nothing', [lines(), reply.waiting, reply.open], ['', null, false]);
    reply.wait({ id: 'a' }).wait({ id: 'b' }); const failed = []; reply.waiting.on('state', (e) => failed.push(e.phase)); reply.fail('No');
    check('lines: fail() tells and ends all', [lines(), failed, reply.open], ['', ['failed'], false]);
    reply.wait({ id: 'a' }); reply.remove(); check('lines: remove() ends all', [reply.waiting, other.waiting.state], [null, 'tool']); chat.destroy();
    const host = d.getElementById('w'), x = UI.wait(host, { state: 'searching' }), y = UI.wait(host, { state: 'tool' }); x.done();
    check('lines: two waits in one host end on their own, busy until the last', [host.children.length, host.getAttribute('aria-busy'), (y.done(), host.getAttribute('aria-busy'))], [1, 'true', null]);
  }

  /* ---- Sound the browser holds back ---- */
  {
    await open('<div id="wrap"><div id="host" style="width:200px"></div></div>', null, ['waits']);
    const ctx = { state: 'suspended', currentTime: 0, resumed: 0, resume() { this.resumed++; this.state = 'running'; return Promise.resolve(); } };
    let loud = 0; ctx.createAnalyser = () => ({ context: ctx, connect() {}, disconnect() {}, getFloatTimeDomainData(b) { b.fill(loud); } });
    const src = { context: ctx, connect() {}, disconnect() {} };
    const run = (ms) => { for (let t = 0; t < ms; t += 16) s.step(16); }, button = () => s.el.querySelector('.ui-stage__unmute');
    s = make({ audio: src }); await s.ready; s.state('talking'); run(2000); check('unmute: off unless asked for', [!!button(), s.el.getAttribute('role')], [false, 'img']); s.destroy();
    const heard = []; let taps = 0, around = 0; d.getElementById('wrap').addEventListener('click', () => { around++; });
    s = make({ audio: src, unmute: true, name: 'Juno' }); await s.ready; s.on('blocked', (e) => heard.push(e.blocked)); s.on('tap', () => { taps++; });
    run(3000); s.read().add('words without any sound '); run(1500); s.stop(); const w1 = UI.wait(d.getElementById('wrap'), { state: 'drafting' }); void w1;
    check('unmute: an idle context and a silent reading show nothing', [!!button(), heard], [false, []]);
    w1.destroy(); s.say({ words: [{ text: 'hello', start: 0, end: 3000 }] }); run(300); ctx.state = 'running'; run(1000); check('unmute: a context that is only slow to start shows nothing', !!button(), false);
    ctx.state = 'suspended'; s.say({ words: [{ text: 'hello', start: 0, end: 5000 }] }); run(900);
    check('unmute: speaking into a held context shows a named button, in a group', [button() && button().tagName, button() && button().getAttribute('aria-label'), button() && button().type, s.el.getAttribute('role'), heard], ['BUTTON', 'Turn on sound', 'button', 'group', [true]]);
    const box = button().getBoundingClientRect(), all = s.el.getBoundingClientRect();
    if (real) check('unmute: big enough for a finger, below the mouth, inside the circle', [d.elementFromPoint(box.left + box.width / 2, box.top - 7) === button() && box.height >= 28 && box.width >= 44, box.top - all.top > all.height * .78, box.bottom <= all.bottom], [true, true, true]);
    if (real) {
      const host = d.getElementById('host'), at = () => { const b = button().getBoundingClientRect(); return d.elementFromPoint(b.left + b.width / 2, b.top - 5) === button(); };
      host.style.width = '80px'; s.el.style.setProperty('--ui-stage-size', '80px'); await tick(60);
      check('unmute: small, the sign shows little and takes more', [button().getBoundingClientRect().height, at()], [28, true]); host.style.width = '200px'; s.el.style.removeProperty('--ui-stage-size'); await tick(60);
    }
    run(6000); check('unmute: it stays while the context is held', !!button(), true);
    ctx.state = 'running'; run(100); check('unmute: it goes when the context runs', [!!button(), heard, s.el.getAttribute('role')], [false, [true, false], 'img']);
    ctx.state = 'suspended'; s.say({ words: [{ text: 'hello', start: 0, end: 5000 }] }); run(900); button().click();
    check('unmute: a tap resumes inside the tap, and is nobody else’s tap', [ctx.resumed, !!button(), taps, around], [1, false, 0, 0]);
    s.stop(); ctx.state = 'suspended'; s.destroy();

    s = make(); await s.ready; heard.length = 0; s.on('blocked', (e) => heard.push(e.blocked)); let tries = 0, fail = true;
    const retry = () => { tries++; return fail ? Promise.reject(new Error('no')) : Promise.resolve(); };
    s.blocked(retry); check('unmute: blocked() works without the option', !!button(), true);
    button().click(); const at = tries; await tick(20); check('unmute: retry runs at once, and a failed one brings the button back', [at, !!button(), heard], [1, true, [true, false, true]]);
    fail = false; button().click(); await tick(20); check('unmute: a good one ends it', [tries, !!button()], [2, false]);
    const warn = w.console.warn; w.console.warn = () => {}; s.blocked(() => { throw new Error('mine'); }); button().click(); w.console.warn = warn; check('unmute: a retry that throws brings it back', !!button(), true);
    s.blocked(() => Promise.reject(Object.assign(new Error('a newer sound'), { name: 'AbortError' }))); button().click(); await tick(20); check('unmute: a play cut short by a newer sound does not', !!button(), false);
    s.blocked(false); check('unmute: false takes it away', !!button(), false);
    s.blocked(retry); s.stop(); check('unmute: stop() takes it away', !!button(), false);
    s.blocked(retry); s.level(0); run(200); const silent = !!button(); s.audio(() => .5); run(100); check('unmute: sound heard another way takes it away', [silent, !!button()], [true, false]);
    s.destroy(); s = make({ unmute: 'Tap to hear me' }); await s.ready; s.blocked(); check('unmute: the app’s own words', button().textContent, 'Tap to hear me'); s.destroy();
    check('unmute: destroy takes it along', d.getElementById('host').children.length, 0);
  }

  /* ---- Several characters on one clock ---- */
  {
    await open('<div id="host" style="width:200px"></div><div id="h2" style="width:200px"></div>');
    const time = S.clock(), a = make({ clock: time }), b = S(d.getElementById('h2'), { clock: time, seed: 3, avatar: S.rigs.frog }); await a.ready; await b.ready;
    check('clock: it starts playing', [time.playing, time.pause().playing], [true, false]);
    let from = [time.now, a.now.time, b.now.time]; const moved = () => [time.now, a.now.time, b.now.time].map((v, i) => Math.round((v - from[i]) * (i ? 1000 : 1)));
    await tick(200); check('clock: paused, nobody moves', moved(), [0, 0, 0]);
    time.step(500); time.step(-5); time.step(NaN); check('clock: a step moves all by exactly that', moved(), [500, 500, 500]);
    if (real) {
      from = [time.now, a.now.time, b.now.time]; time.play(); await tick(400); time.pause(); const m = moved();
      check('clock: playing, all move together with the page’s frames', [m[0] > 150, Math.abs(m[1] - m[0]) < 2, Math.abs(m[2] - m[0]) < 2], [true, true, true]);
    }
    const errors = [], err = w.console.error; w.console.error = (e) => errors.push(e); a.audio(() => .5); a.el.style.setProperty = () => { throw new Error('mine'); };
    from = [time.now, a.now.time, b.now.time]; time.step(100); time.step(100); w.console.error = err;
    check('clock: one that fails does not stop the others, and is said once', [moved()[2], errors.length], [200, 1]);
    a.destroy(); from = [time.now, a.now.time, b.now.time]; time.step(100); check('clock: a destroyed one has left', moved(), [100, 0, 100]); b.destroy();
    time.play(); const at = time.now; await tick(150); check('clock: with nobody on it, its time stands', time.now, at);
  }

  /* ---- A clip as a video file ---- */
  {
    await open('<div id="host" style="width:200px"></div>');
    s = make({ back: 'meadow' }); await s.ready; await tick(100);
    const why = (p) => p.then(() => '', (e) => e.name === 'AbortError' ? e.name : e.message);
    // The WebKit build for Linux records nothing; there it has to say so.
    const can = real && !!w.MediaRecorder;
    if (can) {
      const stop = new w.AbortController(); stop.abort(); const shown = s.canvas.toDataURL();
      check('film: it can, or it says so', s.supports().film, true);
      const webm = ['vp9', 'vp8'].some((c) => w.MediaRecorder.isTypeSupported('video/webm;codecs=' + c)), kind = (side) => S.sums.filmType(side)[1];
      check('film: a small picture is WebM where the browser has it, a larger one as before', [kind(128), kind(144), kind(160) === kind(512)], [webm ? 'webm' : 'mp4', webm ? 'webm' : 'mp4', true]);
      check('film: a movement that is none, and a stopped one, are refused', [await why(s.film('juggle')), await why(s.film('nod', { signal: stop.signal }))], ['no such movement', 'AbortError']);
      const clip = { length: 800, tracks: { 'head.turn': [[0, -1], [800, 1]] } }, f = await s.film(clip, { size: 129, fps: 20 });
      check('film: a file with its kind and length', [f.blob.size > 1000, f.type === 'video/' + f.ext, ['mp4', 'webm'].includes(f.ext), f.seconds], [true, true, true, .8]);
      const v = d.createElement('video'); v.muted = true; v.src = w.URL.createObjectURL(f.blob); d.body.append(v);
      const once = (name) => new Promise((ok) => { v.addEventListener(name, () => ok(true), { once: true }); w.setTimeout(() => ok(false), 5000); });
      const look = () => { const c = d.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'); g.drawImage(v, 0, 0, 32, 32); return g.getImageData(0, 0, 32, 32).data; };
      const loaded = await once('loadeddata'), ended = once('ended'); await v.play(); const done = await ended; const seek = async (t) => { const there = once('seeked'); v.currentTime = t; await there; await tick(50); return look(); }; const first = await seek(.05), last = await seek(.75);
      check('film: it plays to the end, at its size and length, and it moves', [loaded, done, v.videoWidth, Math.abs(v.duration - .8) <= .12, first.some((x, i) => Math.abs(x - last[i]) > 60), first[3]], [true, true, 128, true, true, 255]);
      check('film: the one on the page is left alone', s.canvas.toDataURL() === shown, true);
      const lone = d.createElement('div'); d.body.append(lone); const gone = S(lone, { avatar: S.rigs.person, clock: 'manual' }); await gone.ready; const never = why(gone.film({ length: 9000, tracks: { 'head.turn': [[0, -1], [9000, 1]] } })); await tick(80); gone.destroy();
      check('film: destroy ends it', await Promise.race([never, tick(2000).then(() => 'still recording')]), 'AbortError');
    }
    const has = async () => { const m = UI.motion(d.getElementById('host'), { rig: S.rigs.person, clip: 'nod' }); await m.stage.ready; const n = [...m.el.querySelectorAll('button')].filter((b) => b.textContent === 'Save as video').length; m.destroy(); return n; };
    if (can) check('film: the movement maker offers it', await has(), 1);
    const R = w.MediaRecorder; w.MediaRecorder = undefined;
    check('film: and not where it cannot', await has(), 0);
    check('film: without a recorder it says so', [s.supports().film, await why(s.film('nod'))], [false, 'this browser cannot record video']); w.MediaRecorder = R; s.destroy();
  }

  if (real) {
    /* Out of sight the text goes by all the same. */
    await open('<div style="height:3000px"></div><div id="host" style="width:200px"></div>');
    s = make({ clock: 'page' }); await s.ready; await tick(200); const from = s.now.time; await tick(200); const rests = s.now.time - from;
    s.read().add('some words nobody sees '); await tick(400); check('read: out of sight its time goes on', [rests, s.now.time - from > .1], [0, true]); s.destroy();
    await open('<div id="host" style="width:200px"></div>');
  }

  if (real) {
    /* Fewer drawings when asked, none behind a dialog, and a hidden tab. */
    await open('<div id="host" style="width:200px"></div><dialog id="over"><p>x</p></dialog><dialog id="own"><div id="in" style="width:120px"></div></dialog>');
    const raf = w.requestAnimationFrame; let asked = 0; w.requestAnimationFrame = (f) => { asked++; return raf.call(w, f); };
    s = make({ clock: 'page', fps: { idle: 5 } }); await s.ready; await tick(300); asked = 0; let t0 = s.now.time; await tick(1000);
    check('stage: fps caps what the page is woken for, and time goes on', [asked <= 9, s.now.time - t0 > .5], [true, true]);
    s.state('listening'); await tick(250); const beats = new Set(); for (let i = 0; i < 40; i++) { beats.add(s.now.time); await tick(10); } check('stage: ... a state without a number is not capped', beats.size > 4, true);
    s.state('auto'); d.getElementById('over').showModal(); await tick(600); t0 = s.now.time; await tick(400); const rests = s.now.time - t0; d.getElementById('over').close(); await tick(900);
    check('stage: behind a modal dialog it rests, and goes on after it', [rests, s.now.time > t0], [0, true]); s.destroy();
    d.getElementById('own').showModal(); s = S(d.getElementById('in'), { avatar: S.rigs.person }); await s.ready; await tick(400); t0 = s.now.time; await tick(400); const lives = s.now.time > t0; d.getElementById('over').showModal(); await tick(700); t0 = s.now.time; await tick(400);
    check('stage: ... in a dialog it lives, until another lies on it', [lives, s.now.time - t0], [true, 0]); d.getElementById('over').close(); d.getElementById('own').close(); s.destroy();
    s = make({ clock: 'page' }); await s.ready; await tick(200); const kept = []; w.requestAnimationFrame = (f) => { kept.push(f); return 1e6; }; await tick(100);
    const v3 = s.read(); v3.add('one two three four five '); await tick(2600); w.requestAnimationFrame = raf; kept.splice(0).forEach((f) => raf.call(w, f)); await tick(80); const old = s.now.mouth; v3.end();
    check('read: after a hidden tab no old words are said', old, 'closed');
    /* A frame that comes an hour late plays nothing back, and what was passed while words came in is not passed again. */
    s.state('auto'); await tick(100); const events = []; s.on('state', () => events.push(1)); s.on('clip', () => events.push(1)); w.requestAnimationFrame = (f) => { kept.push(f); return 1e6; }; await tick(200); const hour = s.now.time; w.requestAnimationFrame = raf; kept.splice(0).forEach((f) => raf.call(w, (at) => f(at + 36e5))); await tick(120);
    check('stage: an hour in a hidden tab is not played back', [s.now.time - hour < 2, events.length < 3], [true, true]); s.destroy();
    s = make({ clock: 'page' }); await s.ready; await tick(200); w.requestAnimationFrame = (f) => { kept.push(f); return 1e6; }; await tick(100); const v4 = s.read(), t4 = s.now.time; v4.add('one two three '); await tick(1700); v4.add('four five six '); await tick(300); w.requestAnimationFrame = raf; kept.splice(0).forEach((f) => raf.call(w, f)); await tick(60);
    check('read: hidden time is passed once', Math.abs(s.now.time - t4 - 2.1) < .6, true); s.destroy();
    s = make({ clock: 'page' }); await s.ready; await tick(200); w.requestAnimationFrame = (f) => { kept.push(f); return 1e6; }; await tick(100); const v5 = s.read(), t5 = s.now.time, p5 = w.performance.now(); for (let i = 0; i < 20; i++) { v5.add('word '); await tick(120); } const real5 = (w.performance.now() - p5) / 1000; w.requestAnimationFrame = raf; kept.splice(0).forEach((f) => raf.call(w, f)); await tick(60);
    check('read: ... also when the words come quickly', Math.abs(s.now.time - t5 - real5) < 1.7, true); v5.end();
    await s.avatar(null); check('stage: without a character the drawing is gone, too', [s.el.hasAttribute('data-ui-live'), s.el.hasAttribute('data-ui-still')], [false, true]); s.destroy();
    const step2 = 1000 / 60; let feed = null, drawn = 0; w.requestAnimationFrame = (f) => { feed = f; return 1; };
    const each = []; for (const fps of [40, 50, 60]) {
      s = make({ clock: 'page', avatar: S.rigs.person, fps }); await s.ready; s.state('talking'); drawn = 0; const from = w.performance.now();
      for (let i = 0, idle = 0; i < 120 && idle < 400; i++) { const f = feed; feed = null; if (f) { const t6 = s.now.time; f(from + i * step2); if (s.now.time !== t6) drawn++; idle = 0; } else { await tick(1); idle++; i--; } }
      each.push(drawn > fps && drawn / 2 <= fps + 1); s.destroy(); if (feed) { const f = feed; feed = null; f(from + 121 * step2); }        // the clock lets go of its last frame
    }
    w.requestAnimationFrame = raf; check('stage: fps is the most it draws', each, [true, true, true]);
    /* At rest it draws seldom because it wants to, and that is no sign of a slow page: it must not step down for it, also where one drawing takes a while. */
    {
      const clear = w.CanvasRenderingContext2D.prototype.clearRect, drawn7 = []; w.CanvasRenderingContext2D.prototype.clearRect = function (...a) { if (this.canvas.isConnected) { const t7 = w.performance.now(); drawn7.push(t7); while (w.performance.now() < t7 + 4.5); } return clear.apply(this, a); };
      s = make({ clock: 'page' }); await s.ready; await tick(5500); drawn7.length = 0; await tick(1500); w.CanvasRenderingContext2D.prototype.clearRect = clear;
      const gaps7 = drawn7.slice(1).map((t7, i) => t7 - drawn7[i]).sort((a, b) => a - b); check('stage: a character at rest is not taken for a slow one', gaps7[gaps7.length >> 1] < 62, true); s.destroy();
    }
    /* At a low rate a timer draws, and nothing asks for frames in between; at rest there is not even a timer. */
    {
      const late = w.setTimeout, wakes = { frames: 0, timers: 0 }; w.requestAnimationFrame = (f) => { wakes.frames++; return raf.call(w, f); }; w.setTimeout = (...a) => { wakes.timers++; return late.apply(w, a); };
      const count = async (ms) => { wakes.frames = wakes.timers = 0; const t8 = s.now.time; await tick(ms); return [wakes.frames, wakes.timers, s.now.time - t8]; }, over = d.getElementById('over');
      s = make({ clock: 'page', fps: 20 }); await s.ready; await tick(300); let n8 = await count(1000);
      check('stage: a low rate asks for no frames in between', [n8[0] <= 5, n8[1] > 8 && n8[1] <= 22, n8[2] > .7], [true, true, true]);
      const still8 = []; for (const [put, take] of [[() => over.showModal(), () => over.close()], [() => { s.el.parentNode.style.display = 'none'; }, () => { s.el.parentNode.style.display = ''; }], [() => over.showModal(), () => { over.remove(); }]]) { put(); await tick(700); const rest8 = await count(600); take(); await tick(400); const on8 = await count(400); still8.push([...rest8, on8[2] > .2]); }
      check('stage: at rest nothing runs, and it goes on when the dialog is closed, when it shows again, when the dialog is taken off the page', still8, [[0, 0, 0, true], [0, 0, 0, true], [0, 0, 0, true]]); d.body.append(over); over.close(); s.destroy();
      const song = d.createElement('audio'); let on9 = false; Object.defineProperty(song, 'paused', { get: () => !on9 }); Object.defineProperty(song, 'readyState', { get: () => 4 }); Object.defineProperty(song, 'currentTime', { get: () => w.performance.now() / 1000 }); song.captureStream = null;
      s = make({ clock: 'page', audio: song }); await s.ready; over.showModal(); await tick(700); const mute9 = await count(500); on9 = true; song.dispatchEvent(new w.Event('playing')); for (let i = 0; i < 40 && s.now.state !== 'talking'; i++) await tick(50);       // it murmurs, with pauses
      check('stage: a player that is silent is not asked, and heard when it starts', [mute9, s.now.state], [[0, 0, 0], 'talking']); over.close(); s.destroy();
      /* What comes after a long rest takes its own time. */
      const states9 = async (ms) => { const seen9 = new Set(); for (let i = 0; i < ms / 20; i++) { seen9.add(s.now.state); await tick(20); } return [...seen9]; };
      s = make({ clock: 'page' }); await s.ready; over.showModal(); await tick(2300); over.close(); let from9 = s.now.time; s.say({ words: [{ text: 'hello', start: 0, end: 900 }] });
      check('stage: words after a long rest are spoken, not skipped', [await states9(500), s.now.time - from9 < .9], [['talking'], true]); s.stop(); s.state('auto'); over.showModal(); await tick(2300);
      from9 = s.now.time; s.follow({ on: () => () => {}, state: 'thinking', phase: 'failed' }); check('stage: ... and a failure shows for its time', [await states9(500), s.now.time - from9 < .9], [['error'], true]); over.close(); s.follow(null); s.destroy();
      const Eye9 = w.IntersectionObserver; let sees9 = null; w.IntersectionObserver = class { constructor(fn) { sees9 = (to) => fn([{ isIntersecting: to }]); } observe() {} disconnect() {} };
      s = make({ clock: 'page' }); w.IntersectionObserver = Eye9; await s.ready; await tick(200); sees9(false); await tick(3000); const lay9 = await count(300); sees9(true); const from10 = s.now.time; s.say({ words: [{ text: 'hello', start: 0, end: 900 }] }); await tick(500);
      check('stage: ... also when it comes into view as they start', [lay9, s.now.time - from10 < .9], [[0, 0, 0], true]); s.destroy();
      let loud9 = .5; s = make({ clock: 'page', audio: () => loud9 }); await s.ready; await tick(300); const hide9 = (to) => { s.el.parentNode.style.display = to; }; hide9('none'); await tick(400); s.stop(); loud9 = 0; await tick(900); loud9 = .5; hide9(''); await tick(700);
      check('stage: after stop() out of sight the next reply is heard', s.now.state, 'talking'); s.destroy();
      const cell = d.createElement('div'); cell.style.width = '80px'; d.body.append(cell); s = S(cell, { avatar: S.rigs.person }); await s.ready; over.showModal(); await tick(800); const cold9 = await count(300); over.append(cell); await tick(500); const warm9 = await count(400); check('stage: put into the dialog that lay on it, it lives', [cold9[2], warm9[2] > .2], [0, true]); over.close(); s.destroy(); cell.remove();
      const cell2 = d.createElement('div'); cell2.style.width = '80px'; d.body.append(cell2); s = make({ clock: 'page', fps: 15 }); const s9 = S(cell2, { avatar: S.rigs.person, fps: 22 }); await Promise.all([s.ready, s9.ready]); let spin9 = true; raf.call(w, function f() { for (const till = w.performance.now() + 9; w.performance.now() < till;); if (spin9) raf.call(w, f); }); await tick(300);        // a busy page: frames and timers fall between each other
      const real9 = w.performance.now(), a9 = s.now.time, b9 = s9.now.time; await tick(3000); const went9 = (w.performance.now() - real9) / 1000; spin9 = false; check('stage: two rates on one page keep real time', [Math.abs(s.now.time - a9 - went9) < .12, Math.abs(s9.now.time - b9 - went9) < .12], [true, true]); s.destroy(); s9.destroy(); cell2.remove();
      const beat9 = S.clock(); s = make({ clock: beat9 }); await s.ready; over.showModal(); await tick(700); const c9 = beat9.now, r9 = w.performance.now(); await tick(800); check('clock: its time goes on while everybody rests', Math.abs(beat9.now - c9 - (w.performance.now() - r9)) < 60, true); beat9.step(100); const c10 = beat9.now, r10 = w.performance.now(); await tick(600); check('clock: ... after a step, too', Math.abs(beat9.now - c10 - (w.performance.now() - r10)) < 60, true); over.close(); s.destroy();
      w.requestAnimationFrame = raf; w.setTimeout = late;
    }
    /* Stepped by hand, too, a hidden tab leaves no old words. */
    {
      let hides = false; Object.defineProperty(d, 'hidden', { configurable: true, get: () => hides }); const turn = (to) => { hides = to; d.dispatchEvent(new w.Event('visibilitychange')); };
      s = make(); await s.ready; s.step(100); const v9 = s.read(); v9.add('one two three four five '); s.step(200); const t9 = s.now.time; turn(true); await tick(1900); turn(false); s.step(16); const gone9 = s.now.time - t9; await tick(1700); const plain9 = s.now.time; s.step(16);
      check('read: a clock stepped by hand lets the time of a hidden tab go by, and no other', [gone9 > 1.7, s.now.time - plain9 < .1], [true, true]);
      const v11 = s.read(); v11.add('one two three four five six seven '); s.step(100); turn(true); await tick(1900); turn(false); const t11 = s.now.time; s.step(1900); s.step(16); check('read: ... nor twice when the app gives it all', Math.abs(s.now.time - t11 - 1.92) < .15, true);
      const own11 = S.clock(); own11.pause(); const cell11 = d.createElement('div'); cell11.style.width = '80px'; d.body.append(cell11); const s11 = S(cell11, { clock: own11, avatar: S.rigs.person }); await s11.ready; s11.read().add('one two three four five six '); own11.step(20); turn(true); await tick(1800); turn(false); const t12 = s11.now.time; own11.step(40); check('clock: a step is exactly that, also after a hidden tab', Math.abs(s11.now.time - t12 - .04) < .005, true); s11.destroy(); cell11.remove();
      s.stop(); s.state('auto'); s.step(100); const t10 = s.now.time; turn(true); await tick(1700); turn(false); s.step(16); check('stage: ... and nothing while it says nothing', s.now.time - t10 < .1, true); s.destroy(); delete d.hidden;
    }
    const outer = d.createElement('dialog'), inner2 = outer.attachShadow ? d.createElement('div') : outer; outer.append(inner2); d.body.append(outer); const root = inner2.attachShadow({ mode: 'open' }), deep = d.createElement('div'); deep.style.width = '120px'; root.append(deep); outer.showModal(); s = S(deep, { avatar: S.rigs.person }); await s.ready; await tick(400); t0 = s.now.time; await tick(400);
    check('stage: ... also from inside a shadow root in the dialog', s.now.time > t0, true); s.destroy(); outer.close(); outer.remove();
    let sounds2 = 0; s = make({ clock: 'page', audio: () => sounds2 }); await s.ready; d.getElementById('over').showModal(); await tick(500); sounds2 = .5; await tick(500); const hears2 = s.now.state; t0 = s.now.time; await tick(300); check('stage: ... and sound that starts behind a dialog is heard', [hears2, s.now.time > t0], ['talking', true]); d.getElementById('over').close(); s.destroy();
  }

  /* ---- Why there is no character ---- */
  {
    await open('<div id="host" style="width:200px"></div>'); const told2 = [], only = { dataOnly: true }, dot = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    check('check: pictures only from inside, when asked', [tiny({ images: { a: dot } }), tiny({ images: { a: 'face.png' } }), tiny({ still: 'face.png' }), tiny({ still: dot }), tiny()].map((r) => [throws(() => S.check(r)), throws(() => S.check(r, only))].map((x) => (x ? 'no' : 'yes')).join()), ['yes,yes', 'yes,no', 'yes,no', 'yes,yes', 'yes,yes']);
    s = make({ avatar: { format: 'other' } }); s.on('error', (e) => told2.push([e.where, e.word])); const none2 = [await s.ready, s.problem && s.problem.where, s.problem && s.problem.word, s.problem && s.problem.error.message];
    const why2 = []; for (const x of [tiny({ version: 99 }), tiny({ images: { a: 'https://example.org/a.png' } }), 'nowhere/at-all.json']) { await s.avatar(x); why2.push(s.problem && s.problem.word); }
    check('stage: ready false comes with a reason', [none2, why2, told2.length >= 3 && told2[told2.length - 1]], [[false, 'avatar', 'format', 'not a character package'], ['version', 'address', 'load'], ['avatar', 'load']]);
    check('stage: ... gone when one comes', [await s.avatar(S.rigs.person), s.problem], [true, null]); s.destroy();
  }

  /* ---- The frog stays on its grid ---- */
  s = make({ avatar: S.rigs.frog, size: 192 }); await s.ready; s.state('talking');
  if (real) {
    const g = s.canvas.getContext('2d'), W = s.canvas.width, k = Math.floor(W / S.check(S.rigs.frog).rig.focus.w); let off2 = 0;
    for (let i = 0; i < 40; i++) { s.level(i % 3 ? .6 : 0); s.step(90); const px = new Uint32Array(g.getImageData(0, 0, W, W).data.buffer); for (let y = 0; y + k <= W; y += k) for (let x = 0; x + k <= W; x += k) { const c = px[y * W + x]; if (px[y * W + x + k - 1] !== c || px[(y + k - 1) * W + x] !== c) off2++; } }
    check('stage: every dot of the frog is a whole square, at a whole size', [k >= 1, off2], [true, 0]);
  }
  s.destroy();
  if (real) {
    /* Pictures differ between states, nothing is empty, and it is cheap. */
    const print = (c) => { const p = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let h = 0, full = 0; for (let i = 0; i < p.length; i += 4) { h = (h * 31 + p[i] + p[i + 1] * 3 + p[i + 2] * 7) | 0; if (p[i + 3] > 0) full++; } return [h, full / (p.length / 4)]; };
    s = make(); await s.ready; const shots = ['idle', 'listening', 'thinking', 'talking', 'working', 'error'].map((x) => { s.state(x); if (x === 'talking') s.viseme('aa'); s.step(700); if (x === 'talking') { s.viseme('aa'); s.step(120); } return print(s.canvas); });
    check('stage: each state looks different and is drawn', [new Set(shots.map((x) => x[0])).size, shots.every((x) => x[1] > .3)], [6, true]);
    s.state('talking'); const began = performance.now(); for (let i = 0; i < 300; i++) { s.level(speech(i / 60)); s.step(16); } const each = (performance.now() - began) / 300;
    check('stage: a drawing takes under 8 ms here' + ` (${each.toFixed(1)})`, each < 8, true); s.destroy();
    s = make({ clock: 'page' }); await s.ready; const frame = real && w.frameElement; if (frame) frame.style.left = 0; /* out of sight it rests */ const before = s.now.time; for (let i = 0; i < 40 && s.now.time <= before + .1; i++) await tick(100); check('stage: the page clock runs', s.now.time > before + .1, true); if (frame) frame.style.left = '';
    s.destroy(); await tick(50);
    d.documentElement.dataset.motion = 'reduce'; s = make(); await s.ready; s.state('listening'); const p1 = print(s.canvas)[0]; s.step(3000); const p2 = print(s.canvas)[0]; s.state('error'); const p3 = print(s.canvas)[0];
    check('stage: with less motion one picture for each state', [p1 === p2, p1 === p3, s.supports().motion], [true, false, false]); s.destroy(); delete d.documentElement.dataset.motion;
    d.getElementById('host').style.width = '40px'; d.getElementById('host').style.setProperty('--ui-stage-size', '40px'); s = make(); await s.ready; check('stage: far away the lips rest and it says so', [s.el.dataset.uiFar, s.supports().lips], ['', false]); s.destroy();
  }

  /* ---- Faults a review found ---- */
  {
    const tracks = [{ readyState: 'live', stop() { this.stopped = true; } }]; let loud = .3, resumed = 0, slept = 0, state = 'suspended';
    w = await load('<div id="host"></div>', { parts: ['stage'], css: ['stage'], before(win) {
      const node1 = { connect() {}, disconnect() {} };
      win.AudioContext = class { get state() { return state; } resume() { resumed++; state = 'running'; return Promise.resolve(); } suspend() { slept++; state = 'suspended'; return Promise.resolve(); } createMediaStreamSource() { return node1; } createAnalyser() { return { fftSize: 0, getFloatTimeDomainData(a) { a.fill(loud); } }; } };
    } }); d = w.document; UI = w.UIComponents; const host = d.getElementById('host'), mk = (o) => UI.stage(host, Object.assign({ clock: 'manual', seed: 3 }, o));
    const rigOf = (more) => Object.assign({ format: 'forge-rig', version: 1, size: [100, 100], parts: [{ id: 'head', art: { draw: [{ path: 'M0 0L9 9L0 9Z', fill: '#fff' }] } }] }, more), bad = (more) => { try { UI.stage.check(rigOf(more)); return ''; } catch (e) { return e.message; } }; // theme-lint: allow
    check('stage: a package with a senseless version is refused at once', [bad({ version: -1e300 }), bad({ version: .5 }), bad({ version: 1 })], ['the package has no version', 'the package has no version', '']);
    const sound = Object.assign(new w.EventTarget(), { paused: false, ended: false, muted: false, readyState: 4, currentTime: 0, play() {}, captureStream: () => ({ getAudioTracks: () => tracks, getTracks: () => tracks }) });
    let s = mk({ audio: sound }); const run = (sec) => { for (let i = 0; i < sec * 20; i++) { sound.currentTime += .05; s.step(50); } };
    run(1); const talks = s.now.state; loud = 0; run(6); check('stage: silence in a sound that goes on is silence', [talks, s.now.state], ['talking', 'idle']);
    sound.paused = true; sound.dispatchEvent(new w.Event('pause')); await tick(1100); check('stage: between two sounds the audio hardware rests', state, 'suspended'); sound.paused = false; run(.5);
    state = 'interrupted'; loud = .3; await tick(950); run(.2); check('stage: after a phone call it listens again', [state, s.now.state], ['running', 'talking']);
    s.destroy(); check('stage: gone, it lets go of the sound', [tracks[0].stopped, slept, state], [true, 2, 'suspended']);
    s = mk(); s.mood('happy', .4); s.say({ words: [{ text: 'hello', start: 0, end: 400 }, { text: 'again', start: 3500, end: 4200 }] }); s.step(1000); const mid = s.now.state; s.step(2800); check('stage: a long pause between words does not end the speech', [mid, s.now.state], ['talking', 'talking']); s.step(5000); check('stage: at the end it does', s.now.state, 'idle');
    s.say({ words: [{ text: 'hello', start: 0, end: 400 }] }, () => { throw new Error('no player'); }); let threw = ''; try { s.step(100); } catch (e) { threw = e.message; } check('stage: a player that fails does not reach the page', threw, '');
    s.destroy(); const player = Object.assign(new w.EventTarget(), { paused: false, ended: true, muted: false, readyState: 4, currentTime: 9, play() {} }); s = mk({ audio: player }); s.say({ words: [{ text: 'hello', start: 0, end: 900 }] }); player.ended = false; for (let i = 0; i < 8; i++) { player.currentTime = i * .05; s.step(50); } check('stage: a plan said at the end of the last sound follows the next one', s.now.mouth !== 'closed', true);
    s.destroy(); s = mk({ name: 5, avatar: rigOf({ name: { a: 1 } }) }); await s.ready; check('stage: a name that is no text is no trouble', /5/.test(s.el.getAttribute('aria-label')), true); s.destroy();
    s = mk(); check('stage: asked again without options, it is the same one', UI.stage(host) === s, true); check('stage: without a name it is a picture, not "Speaking"', s.el.getAttribute('aria-label'), 'Picture'); s.mic(() => { throw new Error('off'); }); s.audio(() => .5); s.step(100); check('stage: a broken microphone does not take the voice away', s.now.state, 'talking'); s.destroy();
    const lost = new w.Event('contextlost', { cancelable: true }); s = mk(); s.canvas.dispatchEvent(lost); check('stage: a lost canvas may come back', lost.defaultPrevented, false); s.destroy();
  }
  if (w && env.done) env.done(w);
};
