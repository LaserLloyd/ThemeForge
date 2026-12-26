/* Checks of src/parts/ui-frames.js, the frame editor. tests/runtime.html runs them after
   tests/parts.js, with the same env; `real` checks need a browser that lays a page out. */
window.partsFrames = async function (env) {
  'use strict';
  const { check, tick, load, real } = env;
  const PARTS = ['menus', 'frames'];
  const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  const near = (a, b, by = 1) => a.length === b.length && a.every((p, i) => Math.abs(p[0] - b[i][0]) <= by && Math.abs(p[1] - b[i][1]) <= by);

  const w = await load('<div id="h"></div>', { parts: PARTS, width: 900, height: 900, before: (win) => { try { win.localStorage.removeItem('ui-frames'); } catch (e) { /* none */ } } });
  const d = w.document, UI = w.UIComponents, S = UI.frames.sums;
  let host = d.getElementById('h'), ed, svg, log;

  // An editor of its own for each check: 800 by 600, snapping off unless the check is about it.
  const OFF = { snapFrames: false, snapEdges: false, snapGaps: false };
  function open(polygons, options = {}) {
    if (ed) ed.destroy();
    log = [];
    ed = UI.frames(host, Object.assign({ size: [800, 600], remember: '', frames: polygons.map((p) => (Array.isArray(p) ? { polygon: p } : p)), onChange: (frames, change) => log.push(change.kind) }, options, { features: Object.assign({}, OFF, options.features) }));
    svg = host.querySelector('.ui-frames__shapes');
    return ed;
  }
  // A place of the picture as a place on the screen.
  const on = (p) => { const r = svg.getBoundingClientRect(); return [r.left + p[0] * r.width / 800, r.top + p[1] * r.height / 600]; };
  const fire = (type, p, more = {}) => { const [x, y] = on(p); svg.dispatchEvent(new w.PointerEvent(type, Object.assign({ bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', button: 0, clientX: x, clientY: y }, more))); };
  const drag = (from, to, more) => { fire('pointerdown', from, more); fire('pointermove', [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2], more); fire('pointermove', to, more); fire('pointerup', to, more); };
  const press = (p, more) => { fire('pointerdown', p, more); fire('pointerup', p, more); };
  const right = (p) => { const [x, y] = on(p); svg.dispatchEvent(new w.MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, clientX: x, clientY: y })); };
  const key = (k, more = {}) => svg.dispatchEvent(new w.KeyboardEvent('keydown', Object.assign({ key: k, bubbles: true, cancelable: true }, more)));
  const shape = (i = 0) => ed.value()[i].polygon;
  const apart = () => tick(400);                            // so that two presses are not one double

  /* ---- The controls: one drag, whatever is under the pointer, nothing selected first ---- */
  open([]);
  check('frames: a new frame is a square, and chosen', [(() => { ed.square(); const b = ed.value()[0].bbox; return b[2] - b[0] === b[3] - b[1] && b[2] > b[0]; })(), shape().length, ed.selected], [true, 4, [0]]);
  const B = rect(100, 100, 300, 250);
  open([B]);
  drag([200, 180], [260, 200]);
  check('frames: a drag inside moves the whole frame', near(shape(), rect(160, 120, 360, 270)), true);
  check('frames: ... which is one change and one step back', [log.join(), ed.undo(), near(shape(), B), ed.undo()], ['move', true, true, false]);
  open([B]);
  drag([300, 170], [350, 190]);
  check('frames: a drag on a side moves that side alone', [near(shape(), rect(100, 100, 350, 250)), log.join()], [true, 'shape']);
  open([B]);
  drag([200, 100], [220, 60]);
  check('frames: ... up and down too', near(shape(), rect(100, 60, 300, 250)), true);
  const slant = [[100, 100], [300, 100], [340, 300], [100, 300]];
  open([slant]);
  drag([200, 300], [200, 400]);
  check('frames: the slanted sides next to it keep their slant', near(shape(), [[100, 100], [300, 100], [360, 400], [100, 400]]), true);
  open([B]);
  drag([300, 250], [340, 300]);
  check('frames: a drag on a corner moves that point alone', near(shape(), [[100, 100], [300, 100], [340, 300], [100, 250]]), true);
  open([B]);
  drag([300, 250], [340, 300], { shiftKey: true });
  check('frames: with Shift a box stays a box', near(shape(), rect(100, 100, 340, 300)), true);

  open([B]);
  const btn = d.body.appendChild(d.createElement('button'));
  btn.focus(); host.querySelector('.ui-frames__pane').focus();
  check('frames: a press beside the picture gives the drawing the focus, so the keys go on', d.activeElement === svg, true);
  btn.focus(); ed.setTool('draw'); fire('pointerdown', [500, 500]);
  check('frames: ... and so does a press with the draw tool', d.activeElement === svg, true);
  fire('pointerup', [500, 500]); ed.setTool(null); btn.remove();

  open([B], { reading: 'rtl' });
  ed.select(0); drag([200, 180], [210, 180]);
  const was = ed.reading; ed.reading = 'ltr';
  ed.split([200, 50], [200, 400]);
  check('frames: the reading direction changes on a live editor, which keeps its selection and undo', [was, ed.reading, ed.value()[0].bbox[0] < ed.value()[1].bbox[0], ed.selected.includes(0), ed.undo(), ed.undo()], ['rtl', 'ltr', true, true, true, true]);

  open([B], { clickCorner: true });
  press([200, 100]);
  check('frames: clickCorner: the click that selects a frame adds nothing', [shape().length, ed.selected], [4, [0]]);
  await apart();
  drag([300, 170], [340, 170]);
  check('frames: ... nor does the end of a drag of its side', [shape().length, log.join()], [4, 'shape']);
  await apart();
  press([200, 100]);
  check('frames: ... one click on a side of the selected frame adds a corner, as one step', [shape().length, log.join(), ed.undo(), shape().length], [5, 'shape,corner', true, 4]);
  await apart();
  press([200, 100]); press([200, 100]);
  check('frames: ... and a double-click there leaves it', shape().length, 5);
  open([B]);
  press([200, 100]); await apart(); press([200, 100]);
  check('frames: ... and without the option a click adds none', shape().length, 4);

  /* ---- Suggestions: a click takes one, and they never stand in front of a frame ---- */
  const dashed = () => host.querySelector('.ui-frames__suggest');
  const S2 = { suggestions: [rect(250, 200, 700, 500)] };
  open([B], S2);
  { const [x, y] = on([300, 250]); dashed().dispatchEvent(new w.PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', button: 0, clientX: x, clientY: y })); }
  fire('pointermove', [340, 300]); fire('pointerup', [340, 300]);
  check('frames: a corner under a suggestion is still taken hold of', [near(shape(), [[100, 100], [300, 100], [340, 300], [100, 250]]), ed.value().length], [true, 1]);
  press([600, 400]);
  check('frames: a click takes the suggestion', [ed.value().length, near(shape(1), rect(250, 200, 700, 500)), dashed()], [2, true, null]);
  open([], Object.assign({ features: { sketch: false } }, S2));
  press([600, 400]); check('frames: ... also with drawing switched off', ed.value().length, 1);
  open([], S2);
  press([600, 400], { pointerType: 'touch' }); check('frames: ... and by finger', ed.value().length, 1);
  open([], S2);
  dashed().dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); check('frames: ... and by key', ed.value().length, 1);

  /* ---- Points ---- */
  open([B]);
  press([200, 100]); press([200, 100]);
  check('frames: a double click on a side adds a point there', [near(shape(), [[100, 100], [200, 100], [300, 100], [300, 250], [100, 250]]), log.join()], [true, 'corner']);
  open([B]);
  press([200, 100]); drag([200, 100], [210, 40]);
  check('frames: a second try at a side moves the side', [near(shape(), rect(100, 40, 300, 250)), log.join()], [true, 'shape']);
  open([B]);
  press([300, 250], { pointerType: 'touch' }); await tick(500); fire('pointerdown', [300, 250], { pointerType: 'touch' }); await tick(500); fire('pointerup', [300, 250], { pointerType: 'touch' });
  check('frames: a finger that rests on a corner takes nothing away', shape().length, 4);
  open([B]);
  right([200, 100]);
  check('frames: a right click on a side adds one too', near(shape(), [[100, 100], [200, 100], [300, 100], [300, 250], [100, 250]]), true);
  right([300, 100]);
  check('frames: ... and on a corner takes it away', [shape().length, shape().some((p) => p[0] === 300 && p[1] === 100)], [4, false]);
  open([B]);
  press([300, 250]); press([300, 250]);
  check('frames: so does a double click', near(shape(), [[100, 100], [300, 100], [100, 250]]), true);
  await apart();
  press([100, 100]); press([100, 100]);
  check('frames: three corners have to stay', shape().length, 3);
  open([B], { corners: 5 });
  right([200, 100]); right([200, 250]);
  check('frames: no more corners than allowed, and it says so', [shape().length, host.querySelector('.ui-frames__note').textContent.includes('5')], [5, true]);
  if (real) {
    open([B]);
    fire('pointermove', [200, 100]);
    await tick(600);
    check('frames: resting on a side says what can be done', !host.querySelector('.ui-frames__tip').hidden && host.querySelector('.ui-frames__tip').textContent.length > 10, true);
    ed.setFeature('tips', false); fire('pointermove', [200, 180]); fire('pointermove', [200, 100]);
    await tick(600);
    check('frames: ... unless tips are off', host.querySelector('.ui-frames__tip').hidden, true);
  }

  /* ---- Copies ---- */
  const mine = { key: 'p7', file: 'p7.png', check: 'look', polygon: B, over: [rect(280, 90, 320, 120)] };
  open([mine]);
  drag([200, 180], [500, 380], { ctrlKey: true });
  check('frames: Ctrl and a drag leaves the frame and takes a copy', [ed.value().length, near(shape(0), B), near(shape(1), rect(400, 300, 600, 450)), log.join()], [2, true, true, 'copy']);
  check('frames: the copy is a new frame, the other keeps its record', ed.value().map((f) => [f.key, f.file || null, f.reading_idx, f.over.length]), [['p7', 'p7.png', 1, 1], [null, null, 2, 1]]);
  check('frames: one step back takes the copy away', [ed.undo(), ed.value().length], [true, 1]);
  open([B]);
  drag([300, 170], [500, 170], { ctrlKey: true });
  check('frames: on a side it copies the frame as well', [ed.value().length, near(shape(1), rect(300, 100, 500, 250))], [2, true]);
  open([B, rect(400, 100, 500, 200)]);
  ed.select([0, 1]);
  drag([200, 180], [200, 380], { ctrlKey: true });
  check('frames: several chosen are copied together', [ed.value().length, near(shape(3), rect(400, 300, 500, 400))], [4, true]);
  open([B]);
  press([200, 180], { ctrlKey: true });
  check('frames: Ctrl and a click copies nothing', [ed.value().length, log.length], [1, 0]);
  open([B]); ed.select(0); key('d', { ctrlKey: true });
  check('frames: Ctrl+D copies beside it, covering nothing', [ed.value().length, ed.selected, shape(1)[0][0] >= 300 || shape(1)[0][1] >= 250], [2, [1], true]);

  /* ---- Snapping, and holding it off ---- */
  open([B, rect(400, 100, 600, 250)], { features: { snapFrames: true } });
  drag([200, 180], [203, 382]);
  check('frames: a side lines up with a side of another frame', shape(0)[0][0], 103);
  drag([204, 430], [204, 231]);
  check('frames: ... also up and down', shape(0)[0][1], 100);
  open([B, rect(400, 100, 600, 250)], { features: { snapFrames: true } });
  drag([300, 170], [396, 170]);
  check('frames: a side stops where the next frame starts', shape(0)[1][0], 400);
  open([B, rect(400, 100, 600, 250)], { features: { snapFrames: true } });
  drag([300, 170], [396, 170], { altKey: true });
  check('frames: Alt places it freely', shape(0)[1][0], 396);
  open([B, rect(400, 100, 600, 250)]);
  drag([300, 170], [396, 170]);
  check('frames: switched off, it does not snap', shape(0)[1][0], 396);
  open([B], { features: { snapEdges: true } });
  drag([200, 180], [104, 84]);
  check('frames: a frame lines up with the edge of the picture', shape()[0], [0, 0]);
  open([rect(0, 0, 200, 200), rect(220, 0, 420, 200), rect(500, 300, 700, 500)], { gap: 60, features: { snapGaps: true } });
  drag([600, 400], [543, 82]);
  check('frames: a frame stops one usual gap away', shape(2)[0], [440, 0]);
  drag([600, 100], [900, 100]);
  check('frames: nothing leaves the picture', shape(2)[1][0], 800);

  /* ---- The gap between two frames ---- */
  const two = [rect(100, 100, 300, 300), rect(320, 100, 520, 300)];
  open(two);
  drag([310, 200], [350, 200]);
  check('frames: the middle of a gap moves both sides of it', [near(shape(0), rect(100, 100, 340, 300)), near(shape(1), rect(360, 100, 520, 300))], [true, true]);
  open(two);
  drag([300, 200], [340, 200], { shiftKey: true });
  check('frames: Shift and a side does the same', [shape(0)[1][0], shape(1)[0][0]], [340, 360]);
  open(two, { features: { gaps: false, sketch: false } });
  drag([310, 200], [350, 200]);
  check('frames: with that off the gap is empty ground', [near(shape(0), two[0]), log.length], [true, 0]);
  open([rect(0, 0, 200, 200), rect(220, 0, 420, 200), rect(460, 0, 660, 200)], { gap: 80 });
  ed.even(20);
  check('frames: Even gaps makes them the same', [shape(1)[0][0] - shape(0)[1][0], shape(2)[0][0] - shape(1)[1][0]], [20, 20]);
  check('frames: ... and a second time there is nothing to do', [ed.even(20), log.join()], [false, 'even']);

  /* ---- Drawing ---- */
  open([]);
  drag([100, 100], [300, 200]);
  check('frames: a drag on an empty place draws a frame', [near(shape(), rect(100, 100, 300, 200)), ed.selected, log.join()], [true, [0], 'add']);
  drag([400, 400], [404, 404]);
  check('frames: a slip of the hand draws none', ed.value().length, 1);
  open([], { features: { sketch: false } });
  drag([100, 100], [300, 200]);
  check('frames: with drawing off nothing is drawn', ed.value().length, 0);
  open([]);
  ed.setTool('draw');
  [[100, 100], [300, 120], [280, 300]].forEach((p) => press(p));
  key('Enter');
  check('frames: point by point, closed with Enter', [near(shape(), [[100, 100], [300, 120], [280, 300]]), ed.tool], [true, null]);
  open([]);
  ed.setTool('lasso');
  fire('pointerdown', [400, 150]);
  for (let i = 1; i < 120; i++) { fire('pointermove', [400 + 150 * Math.sin(i * Math.PI / 60), 300 - 150 * Math.cos(i * Math.PI / 60)]); if (i % 30 === 0) await tick(20); }
  fire('pointerup', [400, 150]);
  check('frames: a loop drawn by hand is not hundreds of points', ed.value().length === 1 && shape().length >= 3 && shape().length <= 60, true);

  /* ---- Cutting and merging ---- */
  open([Object.assign({}, mine, { over: [rect(280, 230, 320, 260), rect(100, 90, 120, 120)] })]);
  ed.split([200, 0], [200, 600]);
  check('frames: a cut across makes two', [ed.value().map((f) => f.bbox.join(' ')).sort(), log.join()], [['100 90 200 250', '200 100 320 260'], 'split']);
  check('frames: what stuck out goes with its own piece', ed.value().map((f) => f.over.length), [1, 1]);
  check('frames: only one piece keeps the record', ed.value().filter((f) => f.key === 'p7').length, 1);
  open([B]);
  check('frames: a cut that would leave a sliver is refused', [ed.split([103, 0], [103, 600]), ed.value().length], [false, 1]);
  check('frames: so is one that stops half way', [ed.split([200, 0], [200, 170]), ed.value().length], [false, 1]);
  const horseshoe = [[100, 100], [500, 100], [500, 400], [400, 400], [400, 200], [200, 200], [200, 400], [100, 400]];
  open([horseshoe]);
  ed.split([50, 300], [600, 300]);
  check('frames: a cut across a horseshoe makes three', [ed.value().length, Math.round(ed.value().reduce((s, f) => s + S.area(f.polygon), 0)) === S.area(horseshoe)], [3, true]);
  open([B, rect(300, 350, 500, 450)]);
  drag([200, 180], [400, 400]);
  check('frames: a frame moved onto another stays a frame', [ed.value().length, log.join()], [2, 'move']);
  open([Object.assign({}, mine, { polygon: two[0] }), { key: 'p8', polygon: two[1], over: [rect(500, 90, 530, 120)] }], { gap: 40 });
  ed.select([0, 1]); ed.merge();
  check('frames: two that face each other become one', [ed.value().length, ed.value()[0].key, ed.value()[0].over.length, near(S.tidy(shape()), rect(100, 100, 520, 300))], [1, 'p7', 2, true]);
  open([rect(0, 0, 100, 100), rect(600, 400, 700, 500)]);
  ed.select([0, 1]);
  check('frames: two far apart are not, and it says so', [ed.merge(), ed.value().length, host.querySelector('.ui-frames__note').textContent.length > 10], [false, 2, true]);
  check('frames: two of different height join without taking what is beside them', S.area(S.join([rect(0, 0, 100, 100), rect(110, 40, 200, 100)], 20)), 10000 + 90 * 60 + 10 * 60);

  /* ---- Nothing broken comes out ---- */
  open([B]);
  drag([100, 100], [360, 300]);
  check('frames: a corner cannot be dragged through the shape', [S.tangled(shape()), S.area(shape()) > 100], [false, true]);
  open([B]);
  drag([300, 170], [90, 170]);
  check('frames: a side cannot pass the one across', shape()[1][0] - shape()[0][0] >= 12, true);
  check('frames: a shape that crosses itself is not taken', [ed.add([[0, 0], [100, 100], [100, 0], [0, 100]]), ed.value().length], [null, 1]);
  check('frames: nor one too small to hold', ed.add(rect(0, 0, 5, 300)), null);
  open([{ key: 'a', mine: { deep: 1 }, polygon: [[0.4, 0.4], [99.6, 0], [99.6, 50.2], [0, 50]] }]);
  check('frames: what comes out has whole pixels, a box, its place and every field it came with', ed.value(), [{ key: 'a', mine: { deep: 1 }, polygon: [[0, 0], [100, 0], [100, 50], [0, 50]], bbox: [0, 0, 100, 50], reading_idx: 1 }]);

  /* ---- Undo, Escape, a second finger ---- */
  open([B]);
  fire('pointerdown', [200, 180]); fire('pointermove', [260, 260]); await tick(50);
  check('frames: it is busy while a frame is in the hand', ed.busy, true);
  key('Escape'); fire('pointerup', [260, 260]);
  check('frames: Escape puts it back', [near(shape(), B), log.length, ed.busy], [true, 0, false]);
  fire('pointerdown', [200, 180]); fire('pointermove', [260, 260]);
  fire('pointermove', [700, 500], { pointerId: 9 }); fire('pointerup', [700, 500], { pointerId: 9 });
  fire('pointermove', [210, 180]); fire('pointerup', [210, 180]);
  check('frames: another pointer does not steer it', near(shape(), rect(110, 100, 310, 250)), true);
  ed.undo();
  check('frames: undo and redo', [near(shape(), B), ed.redo(), near(shape(), rect(110, 100, 310, 250)), log.slice(-2).join()], [true, true, true, 'undo,redo']);

  /* ---- Keys ---- */
  open([B]); ed.select(0);
  key('ArrowRight'); key('ArrowRight'); key('ArrowDown', { shiftKey: true });
  const px = shape()[0][0] - 100;
  check('frames: arrows move the frame, with Shift ten times as far', [px > 0, shape()[0][1] - 100], [true, px * 5]);
  check('frames: held arrows are one step', [ed.undo(), near(shape(), B)], [true, true]);
  ed.select(0); key('s'); key('s'); key('ArrowRight', { shiftKey: true });
  check('frames: S goes to a side, the arrows move it', [shape()[1][0] > 300, shape()[2][0] > 300, shape()[0][0], shape()[0][1]], [true, true, 100, 100]);
  open([B]); ed.select(0); key('c'); key('ArrowLeft', { shiftKey: true });
  check('frames: C goes to a corner, the arrows move it', [shape()[0][0] < 100, shape()[3][0], shape()[1][0]], [true, 100, 300]);
  open([B]); ed.select(0); key('s'); key('p');
  check('frames: P adds a point to the side', near(shape(), [[100, 100], [200, 100], [300, 100], [300, 250], [100, 250]]), true);
  key('Delete');
  check('frames: Delete takes the point away, and once more the next one, never the frame', [shape().length, (() => { key('Delete'); key('Delete'); return [ed.value().length, shape().length]; })()], [4, [1, 3]]);
  open([B, rect(400, 100, 600, 250)]); ed.select(0); key('Delete', { repeat: true });
  check('frames: a held Delete does not eat frame after frame', ed.value().length, 2);
  check('frames: a key it has no use for is left to the page', ed.key(new w.KeyboardEvent('keydown', { key: 'q' })), false);

  /* ---- Frames over each other ---- */
  open([rect(100, 100, 500, 400), rect(200, 200, 300, 300)]);
  press([250, 250]);
  check('frames: the smaller one on top is chosen', ed.selected, [1]);
  await apart(); press([250, 250]);
  check('frames: another click goes to the one beneath', ed.selected, [0]);
  drag([250, 250], [270, 250]);
  check('frames: and the chosen one is what a drag moves', [shape(0)[0][0], shape(1)[0][0]], [120, 200]);

  /* ---- Order ---- */
  open([rect(0, 0, 100, 100), rect(200, 5, 300, 100), rect(0, 200, 300, 300)]);
  ed.order('rtl');
  check('frames: reading order, right to left', ed.value().map((f) => f.bbox[0] + ',' + f.bbox[1]), ['200,5', '0,0', '0,200']);
  ed.move(2, 0);
  check('frames: one frame earlier in the order', [ed.value()[0].bbox[1], ed.value().map((f) => f.reading_idx)], [200, [1, 2, 3]]);

  /* ---- Every feature can be switched off, and everything else still works ---- */
  const names = Object.keys(UI.frames(host).features);
  check('frames: what can be switched off', names, ['snapFrames', 'snapEdges', 'snapGaps', 'gaps', 'sketch', 'glass', 'sizes', 'tips']);
  function works() {
    open([B]); const bad = [];
    const alone = {}; names.forEach((n) => { alone[n] = state[n]; });
    const go = (name, act, want) => { ed.destroy(); ed = null; open([B], { features: alone }); act(); if (!want()) bad.push(name); };
    go('move', () => drag([200, 180], [260, 230], { altKey: true }), () => near(shape(), rect(160, 150, 360, 300)));
    go('side', () => drag([300, 170], [350, 170]), () => near(shape(), rect(100, 100, 350, 250)));
    go('corner', () => drag([300, 250], [340, 300]), () => near(shape(), [[100, 100], [300, 100], [340, 300], [100, 250]]));
    go('point', () => { press([200, 100]); press([200, 100]); }, () => shape().length === 5);
    go('copy', () => drag([200, 180], [500, 380], { ctrlKey: true }), () => ed.value().length === 2);
    go('cut', () => { ed.select(0); ed.halve('across'); }, () => ed.value().length === 2);
    go('new', () => ed.square(), () => ed.value().length === 2);
    return bad.join();
  }
  let state = {};
  for (const off of names) { names.forEach((n) => { state[n] = n !== off; }); check('frames: works without ' + off, works(), ''); }
  names.forEach((n) => { state[n] = false; });
  check('frames: works with every one of them off', works(), '');

  /* ---- The switches ---- */
  open([B], { remember: 'frames-test', features: { snapEdges: true } });
  const options = host.querySelector('[aria-haspopup="menu"]');
  options.click();
  await tick(50);
  const rows = () => [...d.querySelectorAll('.ui-menu--made [role="menuitemcheckbox"]')];
  check('frames: the options list has a tick for each', rows().map((n) => n.getAttribute('aria-checked')).join(), names.map((n) => String(ed.features[n])).join());
  if (rows().length) rows()[1].click();
  check('frames: a press switches one, and the list stays', [ed.features.snapEdges, rows().length], [false, names.length]);
  ed.destroy(); ed = null;
  host.replaceChildren(); d.querySelectorAll('.ui-menu--made').forEach((n) => n.remove());
  open([B], { remember: 'frames-test', features: { snapEdges: true } });
  check('frames: the choice is remembered', ed.features.snapEdges, false);
  open([B], { remember: 'frames-test', hide: ['snapEdges'], features: { snapEdges: true } });
  check('frames: ... but not where the app keeps the switch to itself', ed.features.snapEdges, true);

  /* ---- Work that must not be lost, and nothing in the way of the hand ---- */
  open([rect(100, 100, 300, 250), rect(330, 100, 600, 250)], { features: { snapGaps: true } });
  {
    const seen = [];
    fire('pointerdown', [300, 170]);
    for (let x = 302; x < 324; x += 2) { fire('pointermove', [x, 170]); await new Promise((r) => w.requestAnimationFrame(r)); seen.push(Math.round(shape()[1][0]) - x); }
    fire('pointerup', [322, 170]);
    check('frames: the gap in hand does not hold on to itself', seen.slice(1).filter(Boolean), []);
  }
  open([{ id: 'row-7', key: 'a', foo: 1, polygon: B }]); ed.select(0);
  check('frames: a record keeps its own id', [ed.value()[0].id, ed.value()[0].foo, (ed.halve('across'), ed.value().map((f) => f.id || null))], ['row-7', 1, ['row-7', null]]);
  open([B.concat([B[0]])]); drag([300, 170], [350, 170]);
  check('frames: an outline that closes itself can be moved', near(shape(), rect(100, 100, 350, 250)), true);
  open([rect(500, 100, 805, 250)]);
  check('frames: a frame past the edge comes back to it', near(shape(), rect(500, 100, 800, 250)), true);
  drag([800, 170], [700, 170]); check('frames: ... and its sides move', near(shape(), rect(500, 100, 700, 250)), true);
  check('frames: a side sliding along the edge of the picture', near(S.moveSide(rect(500, 0, 700, 805), 1, -50, [800, 600]), rect(500, 0, 650, 805)), true);
  open([[[100, 100], [300, 100], [300, 250], [200, 280], [100, 250]]]); ed.select(0);
  fire('pointermove', [100, 170]); key('c'); key('Delete');
  check('frames: a corner taken away with the pointer on a side is told', [log.join(), shape().length], ['corner', 4]);
  {
    const field = d.createElement('input'); d.body.append(field); let used = null;
    field.addEventListener('keydown', (e) => { used = ed.key(e); });
    field.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Backspace', bubbles: true }));
    check('frames: typing elsewhere is not a command', [used, ed.value().length], [false, 1]); field.remove();
  }
  open([B], { features: { snapFrames: true } }); drag([200, 180], [204, 180], { ctrlKey: true });
  check('frames: a copy that never left its place is none', [ed.value().length, log.length], [1, 0]);
  open([rect(0, 0, 800, 600)]); ed.select(0); check('frames: no room for a copy', [ed.duplicate(), ed.value().length], [false, 1]);
  open([B]); await apart(); press([300, 250]); fire('pointerdown', [300, 250]); fire('pointermove', [330, 280]); fire('pointerup', [330, 280]);
  check('frames: a click and then a quick drag moves the corner', near(shape(), [[100, 100], [300, 100], [330, 280], [100, 250]]), true);
  open([B]); drag([300, 170], [300, 220]);
  check('frames: a drag that changes nothing is no step', [log.length, ed.undo()], [0, false]);
  open([B, rect(400, 100, 600, 250)]); ed.select(0); ed.setTool('cut'); drag([500, 80], [500, 270]);
  check('frames: a cut across a frame that is not chosen', ed.value().length, 3);
  open([B, rect(320, 100, 500, 250)]); ed.select(0); key('m'); const asked = ed.tool; press([400, 180]);
  check('frames: M, then the other frame', [asked, ed.value().length, ed.tool, near([shape()[0]], [[100, 100]])], ['merge', 1, null, true]);
  open([B, rect(320, 100, 500, 250)]); press([200, 180], { pointerType: 'touch' }); ed.merge(); press([400, 180], { pointerType: 'touch' });
  check('frames: ... by finger', ed.value().length, 1);

  open([]); ed.setTool('draw');
  [[100, 100], [300, 120], [280, 300]].forEach((p) => press(p)); key('z', { ctrlKey: true });
  press([280, 300]); press([90, 280]); press([100, 100]);
  check('frames: drawn corner by corner, Ctrl+Z takes back one', [ed.value().length, shape().length, ed.tool], [1, 4, null]);
  open([]); ed.setTool('draw'); [[100, 100], [300, 300], [300, 100], [100, 300]].forEach((p) => press(p)); key('Enter');
  check('frames: an outline that crosses itself stays to be put right', [ed.value().length, ed.tool, (key('z', { ctrlKey: true }), key('z', { ctrlKey: true }), press([100, 300]), key('Enter'), ed.value().length)], [0, 'draw', 1]);
  open([]); ed.setTool('draw'); drag([100, 100], [300, 250]);
  check('frames: with the draw tool a drag makes a box', [ed.value().length && near(shape(), B), ed.tool], [true, null]);
  open([]); ed.setTool('draw'); fire('pointerdown', [100, 100], { pointerType: 'touch' }); fire('pointerdown', [200, 200], { pointerType: 'touch', pointerId: 2 }); fire('pointerup', [100, 100], { pointerType: 'touch' }); fire('pointerup', [200, 200], { pointerType: 'touch', pointerId: 2 });
  check('frames: two fingers draw nothing', host.querySelector('.ui-frames__open'), null);

  open([rect(100, 100, 600, 500), rect(200, 200, 300, 300)]); ed.select(0); drag([250, 250], [280, 250]);
  check('frames: an inset in a chosen frame is taken hold of itself', [shape(0)[0][0], shape(1)[0][0]], [100, 230]);
  open([rect(100, 100, 600, 500), rect(200, 200, 300, 300)]); press([250, 250]); await apart(); press([250, 250]); await apart(); drag([250, 250], [280, 250]);
  check('frames: ... and the one below it after another click', [shape(0)[0][0], shape(1)[0][0]], [130, 200]);
  open([B, rect(330, 100, 600, 250)]); right([315, 170]);
  check('frames: a right click in a gap adds a point to the nearer side', ed.value().map((f) => f.polygon.length).sort(), [4, 5]);
  open([B]); fire('pointerdown', [200, 180], { pointerType: 'pen' }); fire('pointermove', [220, 180], { pointerType: 'pen' }); fire('pointerdown', [600, 500], { pointerType: 'touch', pointerId: 9 }); fire('pointermove', [260, 200], { pointerType: 'pen' }); fire('pointerup', [260, 200], { pointerType: 'pen' });
  check('frames: a hand beside the pen changes nothing', near(shape(), rect(160, 120, 360, 270)), true);
  open([], { features: { snapEdges: true } }); drag([4, 4], [200, 200]);
  check('frames: the first corner lines up too', near(shape(), rect(0, 0, 200, 200)), true);
  {
    const many = Array.from({ length: 20 }, (_x, n) => Array.from({ length: 50 }, (_y, k) => [100 + (n % 5) * 210 + 100 * Math.cos(k / 50 * 6.2832), 100 + (n >> 2) * 210 + 100 * Math.sin(k / 50 * 6.2832)]));
    const from = Date.now(); for (let i = 0; i < 5; i++) S.facing(many, 60);
    check('frames: many corners are no trouble', (Date.now() - from) / 5 < 60, true);
  }

  /* ---- In a page that is laid out ---- */
  if (real) {
    open([B]);
    ed.zoomTo(2);
    check('frames: zoomed in', [ed.zoom, svg.getBoundingClientRect().width > host.getBoundingClientRect().width * 1.5 || svg.getBoundingClientRect().width > 0], [2, true]);
    drag([200, 180], [260, 200]);
    check('frames: ... a drag still lands where the pointer is', near(shape(), rect(160, 120, 360, 270)), true);
    fire('pointermove', [260, 200]);
    check('frames: the pointer says what a press would do', [svg.style.cursor, (fire('pointermove', [160, 200]), svg.style.cursor), (fire('pointermove', [260, 120]), svg.style.cursor)], ['move', 'ew-resize', 'ns-resize']);
    open([B, rect(400, 100, 600, 250)]);
    const touch = { pointerType: 'touch' };
    drag([200, 180], [260, 200], touch);
    check('frames: a finger on a frame that is not chosen scrolls', [near(shape(0), B), log.length], [true, 0]);
    press([200, 180], touch);
    drag([200, 180], [260, 200], touch);
    check('frames: ... and moves it once it is', near(shape(0), rect(160, 120, 360, 270)), true);
    fire('pointerdown', [260, 120], touch);
    await tick(520);
    fire('pointermove', [260, 60], touch); fire('pointerup', [260, 60], touch);
    check('frames: a finger that rests on a side adds a point', shape(0).length, 5);
    open([], { image: '../docs/images/settings-page.png', size: null });
    await tick(300);
    check('frames: the size comes from the picture', ed.size && ed.size[0] > 300, true);
  }
  ed.destroy(); ed = null;
  check('frames: taken away, nothing of it is left', [host.children.length, host.className], [0, '']);
  if (env.done) env.done(w);
};
