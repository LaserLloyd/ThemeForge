/* Checks of strips: sheets of frames a mouth and lids play instead of being bent. Frames in flat colours, so that one dot tells which is
   seen. tests/runtime.html runs them after tests/parts-takes.js, with the same env. */
window.partsStrips = async function (env) {
  'use strict';
  const { check, load, tick } = env, N = 240, C = 60, SKIN = '#f0c09c', COLOURS = ['#f0c09c', '#ff0000', '#00ff00', '#0000ff', '#ffff00', '#00ffff', '#ff00ff'];
  const w = await load('<div id="host"></div>', { parts: ['stage'], css: ['stage'] }), d = w.document, S = w.UIComponents.stage, sums = S.sums, warn = w.console.warn; let warned = 0; w.console.warn = () => { warned++; };

  /* ---- The graph: shut 0, ajar 2 by 1, open 4 by 3, round 6 by 5; 3 and 5 look alike ---- */
  const strip = { sheet: 'frames', cell: [C, C], count: 7, at: [80, 130, 80, 80], keys: { shut: 0, ajar: 2, open: 4, round: 6 }, ways: [['shut', 'ajar', [0, 1, 2]], ['ajar', 'open', [2, 3, 4]], ['ajar', 'round', [2, 5, 6]]], links: [[3, 5]] }, graph = sums.graphOf(strip);
  check('strips: the shortest way, through frames that look alike', [graph.way(0, 4), graph.way(4, 6)], [[0, 1, 2, 3, 4], [4, 3, 5, 6]]);
  check('strips: a sound takes its shape or the nearest there is, and a weak one part of the way', [graph.place('aa', 1), graph.place('E', 1), graph.place('aa', .5), graph.place('PP', 1)], [4, 4, 2, 0]);
  const heard = [[100, 'aa'], [220, 'PP'], [280, 'O'], [420, 'sil'], [1500, 'sil']], score = sums.score(sums.plan({ visemes: heard })), steps = sums.stepsOf(score, graph);
  check('strips: every place has its time, and nothing is left before it was reached', [steps.length > 3, steps.every((s, i) => s.from <= s.due && (!i || s.from >= steps[i - 1].due - 1e-6))], [true, true]);
  const walker = sums.walkerOf(graph), seen = [], jumps = []; let last = 0; const depth = [0, 1, 2, 3, 4, 3, 4]; for (let ms = 0; ms < 1300; ms += 1000 / 60) { const [a, b, u] = walker.step(1 / 60, { score, at: ms, volume: .8 }), now = depth[a] * (1 - u) + depth[b] * u; seen.push([ms, a, b, u, now]); jumps.push(Math.abs(now - last)); last = now; }
  const near = (ms) => seen.reduce((x, y) => (Math.abs(y[0] - ms) < Math.abs(x[0] - ms) ? y : x))[4], shut = score.shuts[0];
  check('strips: open for ah, really shut for p, round for oh, shut at the end', [near(150) > 2.5, near((shut.from + shut.to) / 2) < .05, near(360) > 2, near(1200) < .02], [true, true, true, true]);
  check('strips: no drawing goes further than three frames', Math.max(...jumps) < 3, true);

  /* ---- Drawn ---- */
  const draw = (fn, W, H) => { const c = d.createElement('canvas'); c.width = W; c.height = H; fn(c.getContext('2d')); return c.toDataURL(); }, oval = (g, x, y, rx, ry, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); };
  const picture = draw((g) => { g.fillStyle = '#78aad2'; g.fillRect(0, 0, N, N); oval(g, 120, 120, 70, 90, SKIN); [90, 150].forEach((x) => oval(g, x, 100, 14, 9, '#222222')); g.fillStyle = '#96323c'; g.fillRect(95, 158, 50, 3); }, N, N);
  const frames = (rows) => draw((g) => COLOURS.forEach((c, i) => { g.fillStyle = c; g.fillRect(i % 4 * C, Math.floor(i / 4) * C, C, C); }), C * 4, C * rows), lids = draw((g) => ['#000000', '#808080', '#ffffff'].forEach((c, i) => { g.fillStyle = c; g.fillRect(i * C, 0, C, C); }), C * 3, C);
  const eyes = [90, 150].map((x) => ({ from: [x - 14, 100], to: [x + 14, 100], up: [x, 91], down: [x, 109], iris: [x, 100] })), mouth = { from: [95, 160], to: [145, 160], top: [120, 160], bottom: [120, 160], chin: [120, 200] };
  const raw = (sheet, more = {}) => ({ format: 'forge-rig', version: 1, size: [N, N], focus: { x: 120, y: 120, w: N, face: 0 }, images: { picture, frames: sheet, lids }, parts: [{ id: 'face', art: { image: 'picture', at: [0, 0, N, N], face: { speaks: 'still', head: { x: 120, y: 120, w: 140, h: 180, turn: 0 }, neck: [120, 215], eyes, mouth, strips: Object.assign({ mouth: strip, lids: { sheet: 'lids', cell: [C, C], count: 3, at: [60, 80, 120, 40], keys: { up: 0, down: 2 }, ways: [['up', 'down', [0, 1, 2]]] } }, more) } } }] });
  const good = raw(frames(2)), { rig, notes } = S.check(good); check('strips: the format is read, and one that does not fit together is left out and said', [Object.keys(rig.parts[0].arts.rest.face.strips), notes.length, S.check(raw(frames(2), { mouth: Object.assign({}, strip, { ways: [['shut', 'open', [0, 99]]] }) })).notes.length], [['mouth', 'lids'], 0, 1]);
  const pictures = {}; for (const k of Object.keys(rig.images)) { const i = new w.Image(); i.src = rig.images[k]; await i.decode(); pictures[k] = i; }
  const sheet = d.createElement('canvas'); sheet.width = sheet.height = N; const g = sheet.getContext('2d', { willReadFrequently: true }), rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), dot = (x, y) => Array.from(g.getImageData(x, y, 1, 1).data).slice(0, 3), like = (x, y, c, by = 12) => dot(x, y).every((v, i) => Math.abs(v - rgb(c)[i]) <= by);
  const doll = sums.puppet(rig, pictures), pose = (ch, more, to = doll, dt = 0) => { if (!dt) to.reset(); to.draw(g, N, Object.assign({ ch, art: {}, hide: {}, order: {}, mask: {}, mouth: 'closed' }, more), dt, true); };
  pose({}); check('strips: at rest it is the picture itself, and the mouth can speak', [like(120, 145, SKIN), like(120, 160, '#96323c', 40), doll.lips], [true, true, true]);
  pose({}, { say: { sound: 'aa', size: 1.2 } }); check('strips: an ah is its frame, and the picture around it is not bent', [like(120, 170, COLOURS[4]), like(70, 170, SKIN)], [true, true]);
  pose({}); const mixed = []; for (let i = 0; i < 60; i++) { pose({}, { say: { sound: 'aa', size: 1.2 } }, doll, 1 / 400); mixed.push(dot(120, 170)); } check('strips: on the way two neighbours are mixed', mixed.some((c) => c[0] > 40 && c[0] < 215 && c[1] > 40), true);
  pose({ lids: 1 }); const both = [like(90, 100, '#ffffff'), like(150, 100, '#ffffff')]; pose({ lids: .5 }); const half = like(90, 100, '#808080'); pose({ wink: 1 }); check('strips: lids are the nearest frame, a wink is one eye', [both, half, like(90, 100, '#222222'), like(150, 100, '#ffffff')], [[true, true], true, true, true]);

  /* ---- A laugh and a mood ---- */
  const laugh = []; for (let t = 0; sums.laughAt(t); t += .01) laugh.push(sums.laughAt(t).open); let turns = 0; laugh.forEach((v, i) => { if (i > 1 && laugh[i - 1] < v && laugh[i - 1] <= laugh[i - 2]) turns++; });
  check('strips: a laugh is five breaths, each smaller, and ends', [turns, Math.abs(Math.min(...laugh.slice(30, 60)) - .22) < .06, Math.min(...laugh.slice(90, 120)) > .4, laugh[laugh.length - 1] < .1], [5, true, true, true]);
  const merry = raw(frames(2), { happy: { sheet: 'frames', cell: [C, C], count: 7, at: [40, 60, 160, 140], keys: { rest: 0, laugh: 2, happy: 4 }, ways: [['rest', 'laugh', [0, 1, 2]], ['laugh', 'happy', [2, 3, 4]]] } }), glad = sums.puppet(S.check(merry).rig, pictures), mood = (more) => pose({}, Object.assign({ look: { name: 'happy', much: 1 } }, more), glad);
  mood({}); const full = like(120, 175, COLOURS[4]), eyesKeep = like(120, 105, COLOURS[2]); mood({ laugh: { open: 0 } }); const less = like(120, 175, COLOURS[2]); mood({ talks: true, say: { sound: 'PP', size: 0 } }); check('strips: a mood is its frame, its eyes stay those of the quiet laugh, a laugh goes between the two, and the words keep the mouth', [full, eyesKeep, less, like(120, 105, SKIN), like(120, 175, SKIN)], [true, true, true, false, true]);

  const ways = { count: 5, keys: { rest: 0, laugh: 2, happy: 4 }, ways: [['rest', 'laugh', [0, 1, 2]], ['laugh', 'happy', [2, 3, 4]]], links: [] }, face = sums.moodOf(ways), go = (n, ask) => { let r; for (let i = 0; i < n; i++) r = face.step(1 / 60, Object.assign({ much: 1, laugh: null, words: false, free: true }, ask)); return r; };
  const talks = go(60, { words: true }), waits = go(20, { free: false }), first = go(4, { laugh: { open: 1 } }), laughs = go(40, { laugh: { open: 1 } });
  check('strips: the mouth of a mood waits until the words are done, then goes before the eyes, which stop at the quiet laugh', [talks[3] < .05, talks[7] > .5, waits[3] < .05, first[3] > .5, first[7] <= Math.max(first[3], 1) + .05, laughs[3] > 3.5, laughs[7] < 2.1], [true, true, true, true, true, true, true]);
  const m = sums.mind({ seed: 7, soft: true }), nods = []; m.state('talking'); m.say({ visemes: [[0, 'aa'], [200, 'O'], [500, 'E'], [800, 'sil']], words: [{ text: 'amazing', start: 0, end: 800 }] }); for (let i = 0; i < 150; i++) { if (i === 40) { m.state('idle'); m.play('laugh'); } if (i === 90) m.play('celebrate'); m.step(1 / 60); nods.push(m.out.ch['head.nod']); }
  check('strips: whoever begins to move the head takes it over from where it is', Math.max(...nods.slice(1).map((v, i) => Math.abs(v - nods[i]))) < .16, true);

  const few = sums.graphOf({ count: 4, keys: { shut: 0, ajar: 1, open: 2, round: 3 }, ways: [['shut', 'ajar', [0, 1]], ['ajar', 'open', [1, 2]], ['shut', 'round', [0, 3]]], links: [] }), cutter = sums.walkerOf(few), talk = sums.score(sums.plan({ visemes: [[0, 'aa'], [90, 'PP'], [150, 'O'], [260, 'aa'], [330, 'DD'], [400, 'E'], [520, 'PP'], [580, 'aa'], [760, 'sil']] })), holds = [], mixes = []; let was1 = -1;
  for (let ms = 0; ms < 1200; ms += 1000 / 60) { const [a, , u] = cutter.step(1 / 60, { score: talk, at: ms, volume: 1 }); mixes.push(u); if (a === was1) holds[holds.length - 1]++; else { holds.push(1); was1 = a; } }
  check('strips: from drawing to drawing none is mixed, and each stays for three pictures at least', [holds.length > 4, Math.max(...mixes), Math.min(...holds.slice(1)) >= 3], [true, 0, true]);

  /* ---- The head from several sides ---- */
  const round1 = sums.aroundOf({ count: 9, keys: { front: 0, left18: 2, left35: 4, right18: 6, right35: 8 }, ways: [['front', 'left18', [0, 1, 2]], ['left18', 'left35', [2, 3, 4]], ['front', 'right18', [0, 5, 6]], ['right18', 'right35', [6, 7, 8]]], links: [] }), way1 = []; for (let i = 0; i < 60; i++) way1.push(round1.step(1 / 60, -1, false)); const far1 = way1[59]; for (let i = 0; i < 30; i++) way1.push(round1.step(1 / 60, 0, true));
  const lidder = sums.aroundOf({ count: 5, keys: { front: 0, right20: 2 }, ways: [['front', 'right20', [0, 1, 2]]], links: [], lids: { right20: { half: 3, down: 4 } } });
  check('strips: a side that is drawn with its eyes shut can blink, on the way there it cannot', [lidder.lidded(2, 0), lidder.lidded(2, .5), lidder.lidded(2, 1), lidder.lidded(1, 1)], [2, 3, 4, 1]);
  check('strips: a head goes to a side over every frame between, and is back at the front soon', [[...new Set(way1.slice(0, 60))], far1, way1[89]], [[-1, 1, 2, 3, 4], 4, -1]);
  const thinker = sums.mind({ seed: 5, soft: true, has: () => true }), sides = { thinking: 0, talking: 0 }; thinker.state('thinking'); for (let i = 0; i < 300; i++) { thinker.step(1 / 60); sides.thinking = Math.max(sides.thinking, Math.abs(thinker.out.ch['head.around'])); } thinker.state('talking'); thinker.step(.05); for (let i = 0; i < 600; i++) { thinker.step(1 / 60); sides.talking = Math.max(sides.talking, Math.abs(thinker.out.ch['head.around'])); }
  check('strips: it looks to a side to think, and speaks from the front', [sides.thinking > .4, sides.talking], [true, 0]);

  /* ---- What still moves keeps the stage from drawing seldom, and nothing else does ---- */
  const TURN = { sheet: 'frames', cell: [C, C], count: 7, at: [40, 20, 160, 180], keys: { front: 0, right20: 3, left20: 6 }, ways: [['front', 'right20', [0, 1, 2, 3]], ['front', 'left20', [0, 4, 5, 6]]] }, sided = raw(frames(2), { turn: TURN }), turner = sums.puppet(S.check(sided).rig, pictures), moves = async (to, n, ch) => { const l = []; for (let i = 0; i < n; i++) { if (i % 20 === 0) await tick(); /* small: only the movement counts, and without a graphics card a drawing takes long */ to.draw(g, 16, { ch: typeof ch === 'function' ? ch(i / 60) : ch, art: {}, hide: {}, order: {}, mask: {}, mouth: 'closed' }, 1 / 60); l.push(to.moves); } return l; };
  pose({}, {}, turner); const front1 = await moves(turner, 30, {}), away1 = await moves(turner, 90, { 'head.around': 1 }), back1 = await moves(turner, 90, { 'head.around': 0 });
  check('strips: a head on its way to a side moves until it is there, and one that stands does not', [front1.some(Boolean), away1.slice(0, 20).every(Boolean), away1[89], back1.slice(0, 10).every(Boolean), back1[89]], [false, true, false, true, false]);
  const swings = async (face, more = {}) => { const file = raw(frames(2)); Object.assign(file.parts[0].art.face, { strips: {} }, face); file.parts.push(Object.assign({ id: 'loose', parent: 'face', pivot: [180, 60], art: { draw: [{ path: 'M180 60h10v60h-10z', fill: '#224466' }] } }, more)); file.parts[0].moves = { 'head.turn': { x: 24 } }; const to = sums.puppet(S.check(file).rig, pictures); pose({}, {}, to);
    /* It rests as somebody rests, with a small slow sway and a breath; then the head turns quickly, stops, and rests again. */
    const idle = (t) => ({ 'head.turn': .05 * Math.sin(t * .9), 'head.tilt': .04 * Math.sin(t * .7), breath: .5 - .5 * Math.cos(t * 1.6) }), before = await moves(to, 180, idle), jerk = await moves(to, 12, (t) => ({ 'head.turn': t * 5 })), after = await moves(to, 300, { 'head.turn': 1 }); return [before.slice(30).some(Boolean), jerk.slice(-4).every(Boolean), after.slice(0, 15).every(Boolean), after[299]]; };
  check('strips: what swings on after the head has stopped moves, at rest it does not: a piece with a spring, one without, a soft part, a loose part', await Promise.all([swings({ bones: [{ at: [60, 60], tip: [45, 190], how: 'hangs', spring: 'pigtail' }] }), swings({ bones: [{ at: [60, 60], tip: [45, 190], how: 'sways' }] }), swings({ soft: [{ kind: 'hair', at: [60, 130], size: [30, 60], hold: [60, 60] }] }), swings({}, { lag: { hz: 1.6, damp: .3 } })]), Array(4).fill([false, true, true, false]));
  {
    /* An app with its own clock reads `calm` with step(0) to choose its rate: it has to hear of all that is seen to move, also where the stage's own rate is right. */
    const host = d.getElementById('host'), old = host.style.width; host.style.width = '16px';
    const s = S(host, { avatar: sided, seed: 5, clock: 'manual', audio: () => 0 }); await s.ready; const go = async (n, each) => { for (let i = 0; i < n; i++) { if (i % 20 === 0) await tick(); s.step(1000 / 60); each(s.step(0)); } };
    /* The same turn drawn once more beside it, by a drawing that is asked itself: from its first picture to its arrival. */
    const twin = sums.puppet(S.check(sided).rig, pictures), wrong7 = []; let turning = 0, calms = 0, apart = 0; twin.reset();
    const look = (out) => { twin.draw(g, 16, Object.assign({}, out, { ch: Object.assign({}, out.ch) }), 1 / 60); if (twin.moves) { turning++; if (out.calm) wrong7.push(turning); } if (out.calm) calms++; if (out.calm !== s.now.calm) apart++; };
    await go(120, look); const rested = calms; turning = 0; s.state('thinking'); await go(150, look);
    check('strips: an app that asks with step(0) hears of a turn from its first picture until it is there, and of the rest after it', [wrong7, turning > 20, rested > 20, calms - rested > 20, apart], [[], true, true, true, 0]);
    s.destroy(); host.style.width = old;
  }
  if (env.real) {
    /* On a clock that is fed by hand, sixty pictures a second: how many of them are drawn while the head goes to a side. */
    const raf = w.requestAnimationFrame, clear = w.CanvasRenderingContext2D.prototype.clearRect; let feed = null, drawn = 0; w.requestAnimationFrame = (f) => { feed = f; return 1; }; w.CanvasRenderingContext2D.prototype.clearRect = function (...a) { if (this.canvas.isConnected) drawn++; return clear.apply(this, a); };
    const s = S(d.getElementById('host'), { avatar: sided, seed: 5, audio: () => 0 }); await s.ready; await tick(400); const from = w.performance.now(), counts = []; s.state('thinking');
    for (let i = 0, idle = 0; i < 161 && idle < 400; i++) { const f = feed; feed = null; if (f) { if (i % 10 === 0) { counts.push(drawn); drawn = 0; } f(from + i * 1000 / 60); idle = 0; } else { await tick(1); idle++; i--; } }
    w.requestAnimationFrame = raf; w.CanvasRenderingContext2D.prototype.clearRect = clear; check('strips: every picture of a turn is drawn, and few while it stands at the side', [counts.slice(6, 10).every((n) => n >= 9), counts.slice(12, 16).every((n) => n <= 5)], [true, true]); s.destroy();
  }

  const cheers = sums.mind({ seed: 2, soft: true }), lipsAt = []; cheers.state('talking'); cheers.say({ visemes: [[0, 'aa'], [200, 'PP'], [280, 'aa'], [600, 'sil']], words: [{ text: 'amazing', start: 0, end: 600 }] }); cheers.play('celebrate'); for (let i = 0; i < 36; i++) { cheers.step(1 / 60); lipsAt.push(!!cheers.out.say); }
  check('strips: while it celebrates a sentence keeps the mouth, also where the lips close', lipsAt.every(Boolean), true);

  /* ---- A piece that is cut out ---- */
  const bit = draw((x) => { x.fillStyle = '#ff00ff'; x.fillRect(0, 0, 20, 60); }, 20, 60), cutRig = raw(frames(2)); cutRig.images.bits = bit; Object.assign(cutRig.parts[0].art.face, { pieces: 'bits', bones: [{ at: [30, 70], tip: [30, 10], wide: 20, how: 'feels', piece: [20, 10, 20, 60], from: [0, 0, 20, 60] }] });
  const bitImage = new w.Image(); bitImage.src = bit; await bitImage.decode(); const cutDoll = sums.puppet(S.check(cutRig).rig, Object.assign({}, pictures, { bits: bitImage })), at3 = (ch) => { pose(ch, {}, cutDoll); return [like(30, 14, '#ff00ff', 40), like(30, 66, '#ff00ff', 40), like(48, 14, '#78aad2', 12)]; };
  check('strips: a piece lies where it was, and when it moves its root stays and nothing beside it goes along', [at3({}), at3({ 'brows.lift': -1 })[1], at3({ 'brows.lift': -1 })[0]], [[true, true, true], true, false]);

  /* ---- Later, cut off, missing ---- */
  const later = Object.assign({}, pictures), sheetOf = later.frames; delete later.frames; const slow = sums.puppet(rig, later), before = slow.lips; pose({}, { say: { sound: 'aa', size: 1.2 }, talks: true, mouth: 'open' }, slow); const still = like(120, 170, SKIN); later.frames = sheetOf; pose({}, { say: { sound: 'aa', size: 1.2 } }, slow);
  check('strips: until the sheet is there the mouth stays shut, then it speaks', [before, still, slow.lips, like(120, 170, COLOURS[4])], [false, true, true, true]);
  const s = S(d.getElementById('host'), { clock: 'manual', seed: 3, avatar: good }); check('strips: a character starts and says when the sheets are there too', [await s.ready, await s.whole, s.supports().lips], [true, true, true]);
  check('strips: a sheet that is cut off, or no picture at all, leaves a character with a shut mouth', [await s.avatar(raw(frames(1))), await s.whole, s.supports().lips, await s.avatar(raw('data:image/png;base64,AAAA')), await s.whole, s.supports().lips, s.problem], [true, true, false, true, false, false, null]);
  s.destroy(); w.console.warn = warn; await tick(); if (env.done) env.done(w);
};
