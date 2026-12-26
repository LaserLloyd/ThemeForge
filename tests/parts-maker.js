/* Checks of the part maker: the sums on made-up pictures, then the tool with a stand-in for the services.
   tests/runtime.html runs them after tests/parts-stage.js, with the same env. */
window.partsMaker = async function (env) {
  'use strict';
  const { check, tick, load, real } = env;
  const N = 200, SKIN = [242, 192, 158], BACK = [120, 170, 210], HAIR = [60, 40, 66], RED = [150, 50, 60], DARK = [40, 30, 40], KEY = [0, 255, 0];
  let w, d, UI, M;
  /* A face in flat colours. `skip` leaves features out, `back` is the colour behind, `s` and `dx` move it all. */
  const paint = (p, test, c) => { for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (test(x + .5, y + .5)) { const i = (y * p.w + x) * 4; p.d[i] = c[0]; p.d[i + 1] = c[1]; p.d[i + 2] = c[2]; p.d[i + 3] = 255; } return p; };
  const oval = (cx, cy, rx, ry) => (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1, rect = (x0, y0, x1, y1) => (x, y) => x > x0 && x < x1 && y > y0 && y < y1;
  const make = (what = {}) => {
    const { skip = '', back = BACK, s = 1, dx = 0 } = what, p = M.blank(N, N), at = (test) => (x, y) => test((x - dx) / s, (y - dx) / s), on = (k) => skip.indexOf(k) < 0;
    paint(p, () => true, back); if (on('body')) { paint(p, at(rect(88, 130, 112, 170)), SKIN); paint(p, at(rect(50, 160, 150, 201)), RED); }
    if (on('head')) { paint(p, at(oval(100, 86, 52, 60)), HAIR); paint(p, at(oval(100, 92, 42, 50)), SKIN); if (on('eyes')) [80, 120].forEach((x) => { paint(p, at(oval(x, 84, 10, 7)), [255, 255, 255]); paint(p, at(oval(x, 84, 5, 5)), DARK); }); if (on('brows')) [80, 120].forEach((x) => paint(p, at(rect(x - 10, 66, x + 10, 70)), DARK)); if (on('mouth')) paint(p, at(rect(88, 116, 112, 120)), RED); }
    return p;
  };
  const marks = () => ({ template: 'flat-front-face', confidence: 1, boxes: { head: [.24, .13, .52, .6], eyeL: [.35, .385, .1, .07], eyeR: [.55, .385, .1, .07], browL: [.35, .33, .1, .02], browR: [.55, .33, .1, .02], mouth: [.44, .58, .12, .02] }, neck: .74, eyes: 'present', brows: 'present', mouth: 'present', open: false });
  const grid = (cols, rows, draw) => { const p = paint(M.blank(300, 200), () => true, KEY); for (let i = 0; i < cols * rows; i++) draw(p, (i % cols + .5) * 300 / cols, (Math.floor(i / cols) + .5) * 200 / rows, i); return p; };
  const mouths = (bad) => grid(3, 2, (p, x, y, i) => { if (!(bad && i > 1)) paint(p, oval(x, y, 24, [3, 6, 20, 12, 18, 8][i]), RED); }), lids = () => grid(1, 2, (p, x, y, i) => [-40, 40].forEach((o) => paint(p, rect(x + o - 20, y - 2 - i * 8, x + o + 20, y + 2), DARK)));
  const sheets0 = () => make({ back: KEY, skip: 'eyes brows mouth', s: 1.03, dx: -3 });
  const px = (p, x, y) => Array.from(p.d.subarray((y * p.w + x) * 4, (y * p.w + x) * 4 + 4)), close = (a, b, by = 14) => a.every((v, i) => i > 2 || Math.abs(v - b[i]) <= by);
  const open = async (body, before) => { if (w && env.done) env.done(w); w = await load(body, { parts: ['stage', 'maker'], css: ['stage', 'maker'], before }); d = w.document; UI = w.UIComponents; M = UI.maker.sums; };

  /* ---- The sums ---- */
  await open('<div id="host"></div>');
  const p = make(), r = M.read('<think>x</think>Here: ```json\n{"template":"beak","confidence":0.9,"head":[240,130,520,600],"neck":740,"eyes":{"state":"covered","left":[550,380,100,70],"right":[350,380,100,70]},"mouth":{"state":"present","box":[440,580,120,20],"open":true}}\n```');
  check('maker: an answer in thousandths, wrapped in words, is read', [r.marks.template, r.marks.boxes.head[0], r.marks.neck, r.marks.open, r.marks.eyes, r.marks.brows], ['beak', .24, .74, true, 'covered', 'none']);
  check('maker: left is left, whoever says it', r.marks.boxes.eyeL[0] < r.marks.boxes.eyeR[0], true);
  const wild = M.read({ template: 'toString', head: [NaN, 0, 1, 1], eyes: { left: [-5, 9, 0, 0], right: 'no' }, mouth: null, confidence: 'high' }); check('maker: nonsense keeps the usual places and says so', [wild.marks.template, wild.marks.boxes.head[0], wild.marks.boxes.eyeL.every((v) => v >= 0 && v <= 1), wild.notes.length > 0], ['flat-front-face', .22, true, true]);
  let said = ''; try { M.read('I cannot help with that.'); } catch (e) { said = e.message; } check('maker: an answer without marks is an error with a reason', /could not be read/.test(said), true);
  check('maker: the question names every kind of face', Object.keys(UI.maker.templates).every((k) => M.lookPrompt(UI.maker.templates).includes('"' + k + '"')), true);
  check('maker: the key colour is one the picture does not have', [M.keyColour(paint(M.blank(60, 60), () => true, [255, 0, 250])).join(), M.keyColour(paint(M.blank(60, 60), () => true, [10, 250, 10])).join() !== '0,255,0'], ['0,255,0', true]);
  const cutOut = M.keyed(make({ back: KEY }), KEY); check('maker: the flat colour goes, the character stays', [px(cutOut, 2, 2)[3], px(cutOut, 100, 100)[3]], [0, 255]);
  check('maker: a back that is not flat is turned down', M.keyed(paint(make({ back: KEY }), (x, y) => (Math.floor(x / 20) + Math.floor(y / 20)) % 2 === 0, BACK), KEY), null);
  const f = M.fit(p, M.keyed(make({ back: KEY, skip: 'eyes brows mouth', s: 1.06, dx: -6 }), KEY)); check('maker: it finds how a sheet lies on the picture', [Math.abs(1 / f.s - 1.06) < .015, Math.abs(f.x - 6 / 1.06 / N) < .012, f.off < .1], [true, true, true]);
  const loose = M.snug(p, [.33, .37, .13, .1]); check('maker: a loose box is drawn tight', [Math.abs(loose[0] - .35) < .012, Math.abs(loose[2] - .1) < .02, Math.abs(loose[3] - .07) < .02], [true, true, true]);
  check('maker: a box on nothing stays', M.snug(p, [.45, .47, .1, .05]).join(), '0.45,0.47,0.1,0.05');
  const flat = M.copy(p); M.smooth(flat, { x: 88, y: 116, w: 24, h: 4 }); check('maker: the mouth closes over in the colour of the skin', close(px(flat, 100, 118), SKIN), true);

  const free = M.build(p, marks()), ids = (b) => b.rig.parts.map((x) => x.id).join();
  check('maker: with no service there is a head with eyes, brows and a mouth', [ids(free), free.slots.mouth.from, free.slots.base.from], ['head,eyes,browL,browR,mouth', 'own', 'own']);
  check('maker: the blank face has no eyes left', [close(px(free.rig.images.head, 80, 84), SKIN), close(px(free.rig.images.head, 100, 118), SKIN)], [true, true]);
  const eyes = free.rig.images.eyes; check('maker: the cut eyes are the dots of the picture', [px(eyes, 80 - free.rig.parts[1].arts.rest.at[0], 84 - free.rig.parts[1].arts.rest.at[1]), px(eyes, 0, 0)[3]], [DARK.concat(255), 0]);
  const ok = (b) => { const c = Object.assign({}, b.rig, { images: {} }); Object.keys(b.rig.images).forEach((k) => { c.images[k] = 'data:image/png;base64,AAAA'; }); return UI.stage.check(JSON.parse(JSON.stringify(c))).notes; };
  check('maker: the stage takes it without a note', ok(free), []);
  const hid = marks(); hid.eyes = 'covered'; hid.brows = 'none'; hid.mouth = 'covered'; const masked = M.build(p, hid); check('maker: behind sunglasses and a mask only the head moves', [ids(masked), ok(masked)], ['head', []]);
  const cutout = make(); for (let i = 0; i < cutout.d.length; i += 4) if (close(cutout.d.subarray(i, i + 4), BACK, 1)) cutout.d.fill(0, i, i + 4); const cutRig = M.build(cutout, marks(), { base: sheets0(), body: make({ back: KEY, skip: 'head' }) }, undefined, { key: KEY }).rig; check('maker: a cut-out picture gets no black back', cutRig.backdrop, undefined);
  const fringe = make(); paint(fringe, rect(60, 40, 76, 69), HAIR); const calm = M.build(fringe, marks()); check('maker: brows under hair stay in the face, both', [ids(calm), calm.slots.brows.from, /hair/.test(calm.slots.brows.why)], ['head,eyes,mouth', 'none', true]);
  const bird = marks(); bird.template = 'beak'; bird.brows = 'none'; const owl = M.build(p, bird); check('maker: a beak stays and opens downwards', [ids(owl), owl.rig.parts[2].z > owl.rig.parts[3].z, ok(owl)], ['head,eyes,beak,mouth', true, []]);

  const sheets = { base: make({ back: KEY, skip: 'eyes brows mouth', s: 1.03, dx: -3 }), body: make({ back: KEY, skip: 'head' }), mouths: mouths(), eyes: lids() }, full = M.build(p, marks(), sheets, undefined, { key: KEY });
  check('maker: with four good sheets every part is drawn', ['base', 'body', 'eyes', 'mouth'].map((k) => full.slots[k].from + (full.slots[k].why || '')), ['drawn', 'drawn', 'drawn', 'drawn']);
  check('maker: head and body come apart, and the stage takes it', [ids(full), px(full.rig.images.head, 3, 3)[3], px(full.rig.images.head, 100, 195)[3], px(full.rig.images.body, 100, 180)[3], ok(full)], ['body,head,eyes,browL,browR,mouth', 0, 0, 255, []]);
  const mouth = full.rig.parts.find((x) => x.id === 'mouth'); check('maker: drawn mouths have the size of the mouth', [mouth.arts.closed.image, Math.abs(mouth.arts.open.at[2] - 25) < 3], ['mouth', true]);
  const why = (bad) => M.build(p, marks(), Object.assign({}, sheets, bad), undefined, { key: KEY }).slots;
  check('maker: another picture is turned down, the rest is kept', [why({ base: grid(1, 1, (q, x, y) => paint(q, oval(x, y, 90, 30), DARK)) }).base.from, why({ mouths: mouths(true) }).mouth.from, why({ mouths: mouths(true) }).eyes.from, why({ eyes: make() }).eyes.from, why({ body: grid(1, 1, () => {}) }).body.from], ['own', 'own', 'drawn', 'own', 'own']);
  check('maker: each refusal has a reason', [why({ mouths: mouths(true) }).mouth.why, why({ eyes: make() }).eyes.why], ['only 2 of the 6 mouths can be used', 'its background is not one flat colour']);
  /* What a real service drew for a face whose mouth is a line: outlined lips, creases beside the closed eyes; and a brow's box that reaches over the lash. */
  {
    const LIP = [246, 176, 166], INK = [16, 12, 14], thin = () => { const q = make({ skip: 'mouth' }); paint(q, rect(88, 117, 112, 119), DARK); [80, 120].forEach((x) => paint(q, rect(x - 11, 75, x + 11, 79), INK)); return q; };
    const lined = grid(3, 2, (q, x, y, i) => { const h = [7, 13, 22, 13, 16, 13][i], wide = i === 4 ? 14 : 30; paint(q, oval(x, y, wide, h), INK); paint(q, oval(x, y, wide - 2, h - 2), LIP); if (i) { paint(q, oval(x, y, wide * .6, h * .5), INK); paint(q, oval(x, y + 1, wide * .3, h * .2), RED); } });
    const loose2 = grid(1, 2, (q, x, y, i) => [-40, 40].forEach((o) => { paint(q, rect(x + o - 20, y - 2 - i * 8, x + o + 20, y + 3), INK); paint(q, rect(x + o - 14, y - 24, x + o + 10, y - 22), INK); }));
    const low = marks(); low.boxes.browL = [.34, .32, .12, .08]; low.boxes.browR = [.54, .32, .12, .08];
    const face = thin(), r2 = M.build(face, low, { mouths: lined, eyes: loose2 }, undefined, { key: KEY }), im = r2.rig.images, m2 = r2.rig.parts.find((x) => x.id === 'mouth').arts.open, seen2 = (q, a, x, y) => { const u = Math.round(x - a.at[0]), v = Math.round(y - a.at[1]); return u >= 0 && v >= 0 && u < q.w && v < q.h ? px(q, u, v)[3] : 0; };
    check('maker: lips that the face does not have come off, the opening stays', [r2.slots.mouth.from, /lips/.test(r2.slots.mouth.why), px(im.mouths, 250, 50)[3], px(im.mouths, 250, 31)[3], px(im.mouths, 224, 50)[3], m2.crop[2] < 46], ['drawn', true, 255, 0, 0, true]);
    check('maker: ... and a face with lips keeps them', M.build(p, marks(), { mouths: mouths() }, undefined, { key: KEY }).slots.mouth.why, undefined);
    check('maker: closed eyes lose the strokes beside the lids', [r2.slots.eyes.from, px(im.lids, 110, 50)[3], px(im.lids, 110, 27)[3]], ['drawn', 255, 0]);
    const brow = r2.rig.parts.find((x) => x.id === 'browL').art, eyes2 = r2.rig.parts.find((x) => x.id === 'eyes').arts.rest;
    check('maker: the lash goes with the eye, not with the brow, and leaves the face', [seen2(im.browL, brow, 80, 68) > 200, seen2(im.browL, brow, 80, 77), seen2(im.eyes, eyes2, 80, 77) > 200, close(px(im.head, 80, 77), SKIN)], [true, 0, true, true]);
    const small = marks(); small.boxes.eyeL = [.37, .4, .06, .04]; small.boxes.eyeR = [.57, .4, .06, .04]; const r3 = M.build(p, small, { eyes: lids() }, undefined, { key: KEY });
    check('maker: a box drawn a little small still takes the whole eye off the face', [r3.slots.eyes.from, close(px(r3.rig.images.head, 72, 84), SKIN), close(px(r3.rig.images.head, 80, 78), SKIN)], ['drawn', true, true]);
    const tiny2 = marks(); tiny2.boxes.eyeL = [.39, .41, .02, .015]; tiny2.boxes.eyeR = [.59, .41, .02, .015]; const r4 = M.build(p, tiny2, { eyes: lids() }, undefined, { key: KEY });
    check('maker: where the open eye cannot be taken off, drawn lids are turned down with the reason', [r4.slots.eyes.from, /open eyes/.test(r4.slots.eyes.why)], ['own', true]);
    /* What is in order stays as it was drawn. */
    const lined2 = (inner, extra) => grid(3, 2, (q, x, y, i) => { const h = [7, 13, 22, 13, 16, 13][i], wide = i === 4 ? 14 : 30; paint(q, oval(x, y, wide, h), INK); paint(q, oval(x, y, wide - 2, h - 2), inner); if (extra && i) paint(q, oval(x, y + 2, wide * .5, h * .4), extra); }), used = (q, mk, sheet) => { const got = M.build(q, mk, { mouths: sheet }, undefined, { key: KEY }).slots.mouth; return got.from + (got.why || ''); };
    const agape2 = marks(); agape2.open = true; const beaky = marks(); beaky.template = 'beak'; beaky.brows = 'none'; const rosy = make({ skip: 'mouth' }); paint(rosy, rect(88, 114, 112, 121), [235, 105, 110]);
    check('maker: mouths that are no lips are used as they are', [used(thin(), marks(), mouths()), used(thin(), marks(), lined2(RED, [230, 120, 130])), used(thin(), marks(), lined2([250, 250, 246])), used(p, agape2, mouths()), used(rosy, marks(), lined2([190, 60, 60], INK)), used(rosy, marks(), lined), used(p, beaky, lined)], ['drawn', 'drawn', 'drawn', 'drawn', 'drawn', 'drawn', 'drawn']);
    const glasses = make({ skip: 'brows' }), bald = marks(); bald.brows = 'none'; [80, 120].forEach((x) => paint(glasses, (u, v) => oval(x, 84, 17.5, 15)(u, v) && !oval(x, 84, 16, 13.5)(u, v), INK)); const g2 = M.build(glasses, bald, { eyes: lids() }, undefined, { key: KEY });
    check('maker: glasses stay on the face when the eyes close', [g2.slots.eyes.from, close(px(g2.rig.images.head, 63, 84), INK), close(px(g2.rig.images.head, 80, 84), SKIN)], ['drawn', true, true]);
    const joined = lids(); paint(joined, rect(120, 48, 180, 50), DARK); const gap = lids(); paint(gap, rect(106, 40, 109, 60), KEY);
    check('maker: a bridge between the lids or a gap in one is still a pair, one eye is not', [joined, gap, grid(1, 2, (q, x, y) => paint(q, rect(x - 60, y - 3, x - 20, y + 3), DARK))].map((sheet) => M.onlyLids(M.keyed(sheet, KEY), 0)), [true, true, false]);
    const pink = [235, 60, 200], tongue = grid(1, 1, (q, x, y) => { paint(q, oval(x, y, 60, 40), INK); paint(q, oval(x, y, 40, 20), pink); }); for (let i = 0; i < tongue.d.length; i += 4) if (tongue.d[i] === 0 && tongue.d[i + 1] === 255) { tongue.d[i] = 255; tongue.d[i + 1] = 0; tongue.d[i + 2] = 255; }
    check('maker: a colour like the key inside a drawing is not see-through', px(M.keyed(tongue, [255, 0, 255]), 150, 100), pink.concat(255));
  }
  const t0 = performance.now(); M.build(p, marks()); check('maker: a small picture takes under a second and a half', performance.now() - t0 < 1500, true);

  /* ---- The tool. Where there is no canvas, one that knows only our made-up pictures. ---- */
  const shown = {}; let n = 0;
  const canvas = (win) => {
    if (real) return; win.Path2D = class {};
    const P = win.HTMLCanvasElement.prototype; P.toDataURL = function (type) { return 'data:' + type + ';base64,AAAA'; };
    P.getContext = function () { const c = this; return this.g = this.g || new Proxy({ createImageData: (a, b) => ({ data: new win.Uint8ClampedArray(a * b * 4) }), getImageData: () => ({ data: c.from.d }), drawImage: (i) => { c.from = i.pic; } }, { get: (o, k) => (k in o ? o[k] : () => {}), set: () => true }); };
    win.Image = class { set src(v) { this.pic = shown[v]; win.setTimeout(() => (this.pic || /AAAA/.test(v) ? this.onload() : this.onerror())); const q = this.pic || { w: 10, h: 10 }; this.naturalWidth = q.w; this.naturalHeight = q.h; } };
  };
  const url = (q) => { if (!real) { const u = 'data:image/png;base64,P' + ++n; shown[u] = q; return u; } const c = d.createElement('canvas'); c.width = q.w; c.height = q.h; const g = c.getContext('2d'), m = g.createImageData(q.w, q.h); m.data.set(q.d); g.putImageData(m, 0, 0); return c.toDataURL('image/png'); };
  await open('<div id="host" style="width:700px"></div>', canvas); const host = d.getElementById('host'), calls = []; let reply = (s) => url({ base: sheets.base, body: sheets.body, mouths: sheets.mouths, eyes: sheets.eyes }[s]), got = null;
  const m = marks(), answer = JSON.stringify({ template: m.template, confidence: .9, head: m.boxes.head, neck: m.neck, eyes: { state: 'present', left: m.boxes.eyeL, right: m.boxes.eyeR }, brows: { state: 'present', left: m.boxes.browL, right: m.boxes.browR }, mouth: { state: 'present', box: m.boxes.mouth } }), answers = ['Hm.', answer];
  const tool = UI.maker(host, { picture: url(p), name: 'Robin', price: .043, provider: 'Example', look: async (q) => { calls.push(['look', q]); return answers.shift(); }, edit: async (q) => { calls.push([q.slot, q]); return reply(q.slot); }, onAccept: (a) => { got = a; } });
  check('maker: a picture alone becomes a character', [await tool.ready, tool.made.rig.format, host.querySelectorAll('.ui-stage').length, host.querySelector('[role="status"]').textContent], [true, 'forge-rig', 1, '']);
  check('maker: a muddled answer is told, not paid for again', [await tool.find(), calls.length], [false, 1]); await tool.find(); check('maker: the next press asks again', [calls.length, tool.marks.confidence], [2, .9]);
  const press = (t) => { const b = [...host.querySelectorAll('button')].find((x) => x.textContent === t && !x.hidden); b.click(); return b; };
  calls.length = 0; press('Find the face for me'); check('maker: it says who gets the picture before the first look', [calls.length, host.querySelector('.ui-maker__bill p').textContent], [0, 'The picture is sent to Example.']); press('Cancel');
  press('Draw better parts'); await tick(5); check('maker: it names the pictures, the cost and the receiver before it sends', [calls.length, /4 pictures, about \$0\.17\. The picture is sent to Example\./.test(host.querySelector('.ui-maker__bill').textContent)], [0, true]);
  press('Draw them'); for (let i = 0; i < 100 && (tool.busy || !calls.length); i++) await tick(20);
  check('maker: each sheet is asked for once, in order', calls.map((c) => c[0]), ['base', 'body', 'mouths', 'eyes']);
  check('maker: the prompt names the key colour and what to remove', [/#[0-9a-f]{6}/.test(calls[0][1].prompt), /eyes, brows, mouth/.test(calls[0][1].prompt), calls[0][1].aspect, calls[2][1].aspect], [true, true, '1:1', '3:2']);
  press('Use this one'); check('maker: the app gets a finished character', [got.rig.name, got.rig.template, Object.values(got.rig.images).every((v) => /^data:image\//.test(v))], ['Robin', 'flat-front-face', true]);
  calls.length = 0; reply = (s) => { if (s === 'body') throw new Error('the plan does not include this model'); return url(sheets[s]); }; check('maker: a refusal stops it, says why and is not tried again', [await tool.draw(), calls.map((c) => c[0]).join(), /plan does not include/.test(host.querySelector('[role="status"]').textContent), !!tool.made, tool.busy], [false, 'base,body', true, true, false]);
  calls.length = 0; let hang; reply = () => new Promise((yes) => { hang = yes; }); const drawing = tool.draw(['mouths']); await tick(5); const next = tool.picture(url(make({ skip: 'brows' }))); hang(url(sheets.mouths)); check('maker: an answer for the last picture does not land on the next', [await next, await drawing, tool.made.slots.mouth.from, calls[0][1].signal.aborted], [true, false, 'own', true]);
  const box = host.querySelector('[data-ui-kind="mouth"]'), x0 = tool.marks.boxes.mouth[0]; box.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true })); check('maker: the arrow keys move a box', Math.abs(tool.marks.boxes.mouth[0] - x0 - .005) < 1e-6, true);
  const eyesPick = host.querySelector('select[aria-label="Eyes"]'); eyesPick.value = 'covered'; eyesPick.dispatchEvent(new w.Event('change')); await tick(400); check('maker: covered eyes are left alone', [tool.made.slots.eyes.from, host.querySelector('[data-ui-kind="eyeL"]').hidden], ['none', true]);
  check('maker: a picture that will not open is said, the last one stays', [await tool.picture('data:image/png;base64,bad!'), host.querySelector('[role="status"]').dataset.uiState, !!tool.made], [false, 'error', true]);
  reply = (s) => url(sheets[s]); eyesPick.value = 'present'; eyesPick.dispatchEvent(new w.Event('change')); await tool.picture(url(p)); reply = (s) => { if (s === 'mouths') throw new Error('busy'); return url(sheets[s]); }; await tool.draw(); press('Draw better parts'); check('maker: what was drawn is not offered again', /^2 pictures/.test(host.querySelector('.ui-maker__bill').textContent), true);
  tool.marks = marks(); await tick(50); const kindPick = host.querySelector('select[aria-label="Kind of face"]'); kindPick.value = 'wide-mouth'; kindPick.dispatchEvent(new w.Event('change')); await tick(400); check('maker: another kind of face keeps the drawings and closes the offer', [tool.made.slots.base.from, host.querySelector('.ui-maker__bill').hidden], ['drawn', true]);
  calls.length = 0; reply = (s) => url(s === 'base' ? make({ back: '#888888' }) : sheets[s]); await tool.picture(url(p)); tool.marks = marks(); await tick(50); await tool.draw(['base', 'body']); check('maker: no body is paid for without a face', [calls.map((c) => c[0]), tool.made.slots.body.why], [['base'], 'the face has to be drawn first']); // theme-lint: allow
  calls.length = 0; reply = (s) => url(sheets[s]); press('Draw better parts'); const go = [...host.querySelectorAll('.ui-maker__bill button')][0]; go.focus(); go.click(); const during = d.activeElement.textContent; for (let i = 0; i < 100 && tool.busy; i++) await tick(20); check('maker: the keyboard stays with Stop, then goes back', [during, d.activeElement.textContent], ['Stop', 'Draw better parts']);
  calls.length = 0; const slowUrl = url(sheets.base); reply = () => { setTimeout(() => press('Stop')); return { arrayBuffer() {}, get [Symbol.toStringTag]() { return 'Blob'; } }; }; w.FileReader = class { readAsDataURL() { setTimeout(() => { this.result = slowUrl; this.onload(); }, 30); } }; await tool.draw(['base', 'body']); check('maker: after Stop nothing more is asked for', calls.map((c) => c[0]), ['base']);
  tool.destroy(); check('maker: gone without a trace', host.children.length, 0);
  const plain = UI.maker(host, {}); check('maker: without a picture it waits for one, and offers no service it does not have', [await plain.ready, host.querySelector('.ui-maker__work').hidden, /Draw better|Find the face/.test(host.textContent)], [false, true, false]); plain.destroy();
  /* ---- Every text is the app's to word: with a mark for each, nothing may be left without one. ---- */
  {
    await open('<div id="host" style="width:700px"></div>', canvas); const host = d.getElementById('host');
    const marked = Object.fromEntries(Object.entries(UI.maker.words).map(([k, v]) => [k, '«' + k + ':' + (v.match(/\{\w+\}/g) || []).join('|') + '»']));
    const bare = (t) => { let was; do { was = t; t = t.replace(/«[^«»]*»/g, ''); } while (t !== was); return /\p{L}/u.test(t); };
    const left = new Set(), said = new Set(), look = () => {
      const skip = (n) => !!n.closest('.ui-maker__stage'), walk = d.createTreeWalker(host, 4); let t;
      while ((t = walk.nextNode())) if (!skip(t.parentElement)) { said.add(t.textContent); if (bare(t.textContent)) left.add(t.textContent); }
      host.querySelectorAll('[aria-label],[title],[alt],[placeholder]').forEach((n) => { if (!skip(n)) ['aria-label', 'title', 'alt', 'placeholder'].forEach((a) => { const v = n.getAttribute(a); if (v) { said.add(v); if (bare(v)) left.add(a + ': ' + v); } }); });
    };
    const status = () => { look(); return host.querySelector('[role="status"]').textContent; }, press = (k, at = host) => [...at.querySelectorAll('button')].find((b) => b.textContent.startsWith('«' + k + ':') && !b.hidden).click();
    let reply = (s) => url(sheets[s]), answer = () => 'Hm.';
    const give = { words: marked, name: '«name»', look: async () => answer(), edit: async (q) => reply(q.slot) };
    const tool = UI.maker(host, Object.assign({ price: .043 }, give)); look();
    await tool.picture(url(p)); look();
    press('find'); look(); press('cancel');
    press('better'); const cost = host.querySelector('.ui-maker__bill p').textContent; look(); press('cancel');
    const texts = { cost: /«bill:«cost:4\|0\.17»\|«goes:«provider:»»»/.test(cost) };
    const seen = [];
    await tool.find(); seen.push(status()); answer = () => new Promise(() => {}); tool.find(); seen.push(status()); press('stop'); look();
    for (const src of ['javascript:alert(1)', 'data:image/png;base64,bad!', url(M.blank(200, 50))]) { await tool.picture(src); seen.push(status()); }
    const Image = w.Image, Reader = w.FileReader;
    w.Image = class { set src(v) { throw new w.DOMException('no', 'SecurityError'); } }; await tool.picture(url(p)); seen.push(status());
    w.Image = class { set src(v) { w.setTimeout(() => this.onload()); } get naturalWidth() { return 0; } }; await tool.picture(url(p)); seen.push(status()); w.Image = Image;
    w.FileReader = class { readAsDataURL() { w.setTimeout(() => this.onerror()); } }; await tool.picture(new w.File(['x'], 'x.png', { type: 'image/png' })); seen.push(status()); w.FileReader = Reader;
    check('maker words: what goes wrong is said in the app\'s words', seen, ['notRead', 'finding', 'notPicture', 'cantOpen', 'longPicture', 'elsewhere', 'emptyPicture', 'cantRead'].map((k) => '«' + k + ':»'));

    /* Each reason a drawn part is turned down, as the list shows it. */
    const again = async (which, give = {}, picture = p) => { reply = (s) => url(give[s] || sheets[s]); await tool.picture(url(picture)); tool.marks = marks(); await tick(150); await tool.draw(which); look(); return tool.made.slots; };
    const reasons = [], note = (slots, k) => { reasons.push(String(slots[k].why).replace(/:.*/, '').slice(1)); };
    const one = (draw) => grid(1, 1, draw), two = (draw) => grid(1, 2, draw), flat = make(), off = sheets0(), thin = make({ back: KEY, skip: 'head' });
    for (let i = 0; i < off.d.length; i += 4) if (!close(off.d.subarray(i, i + 3), KEY, 1)) off.d[i + 2] = Math.max(0, off.d[i + 2] - 100);
    for (let i = 0; i < thin.d.length; i += 4) if (!close(thin.d.subarray(i, i + 3), KEY, 1)) thin.d[i + 3] = 128;
    note(await again(['base'], { base: flat }), 'base'); note({ body: tool.made.slots.body }, 'body');
    note(await again(['base'], { base: one((q, x, y) => paint(q, oval(x, y, 90, 30), DARK)) }), 'base');
    note(await again(['base'], { base: off }), 'base');
    note(await again(['base', 'body'], { body: flat }), 'body');
    note(await again(['base', 'body'], { body: one((q) => paint(q, (x, y) => x > 10 && x < 290 && y > 10 && y < 190 && Math.floor(x / 15) % 2 === 0, DARK)) }), 'body');
    note(await again(['base', 'body'], { body: thin }), 'body');
    for (const eyes of [flat, two(() => {}), two((q, x, y) => paint(q, rect(x - 146, y - 46, x + 146, y + 46), DARK)), two((q, x, y, i) => { if (!i) paint(q, rect(x - 60, y, x + 60, y + 50), DARK); }), two((q, x, y) => paint(q, rect(x - 20, y - 20, x + 20, y + 20), DARK))]) note(await again(['eyes'], { eyes }), 'eyes');
    note(await again(['mouths'], { mouths: flat }), 'mouth');
    note(await again(['mouths'], { mouths: mouths(true) }), 'mouth');
    note(await again(['mouths'], { mouths: grid(3, 2, (q, x, y, i) => { if (i < 5) paint(q, oval(x, y, 24, 8), RED); }) }), 'mouth');
    const hairy = make(); paint(hairy, rect(60, 40, 76, 69), HAIR); await tool.picture(url(hairy)); tool.marks = marks(); await tick(150); look(); note(tool.made.slots, 'brows');
    check('maker words: each reason a part is turned down is the app\'s', reasons, ['whyFlat', 'whyFaceFirst', 'whyOther', 'whyColours', 'whyFlat', 'whyOtherBody', 'whyNoBody', 'whyFlat', 'whyEyesEmpty', 'whyEyesFull', 'whyEyesOver', 'whyNotPair', 'whyFlat', 'whyFew', 'whyOurs', 'whyHair']);

    /* The service: working, failing, taking too long, sending nothing, done. */
    await tool.picture(url(p)); reply = () => new Promise(() => {}); tool.draw(['base']); const working = status(); press('stop'); look();
    check('maker words: what is being drawn is named', working, '«drawing:«sheetBase:»|1|1»');
    const failed = [];
    for (const bad of [() => { throw new Error('«app»'); }, () => Promise.reject(new w.DOMException('«app»', 'TimeoutError')), () => 42]) { reply = bad; await tool.draw(['base']); failed.push(status()); }
    check('maker words: a service error, a timeout and an empty answer', failed, ['«failed:«app»»', '«failed:«app»»', '«failed:«noPicture:»»']);
    reply = (s) => url(sheets[s]); tool.marks = marks(); await tick(150); await tool.draw(); look();
    tool.marks = Object.assign(marks(), { eyes: 'covered' }); await tick(150); look();
    const Click = w.HTMLAnchorElement.prototype.click; let saved = ''; w.HTMLAnchorElement.prototype.click = function () { saved = this.download; }; press('use'); press('save'); look();
    check('maker words: the file keeps the name the app chose', saved, '-name-.json');
    tool.destroy();
    for (const [how, k] of [[{ price: .043, plan: true }, 'costPlan'], [{}, 'costNone']]) { const other = UI.maker(host, Object.assign({}, give, how)); await other.picture(url(p)); press('better'); texts[k] = host.querySelector('.ui-maker__bill p').textContent.startsWith('«bill:«' + k + ':'); look(); other.destroy(); }
    const unnamed = UI.maker(host, { words: marked }); await unnamed.picture(url(p)); press('save'); w.HTMLAnchorElement.prototype.click = Click; look(); unnamed.destroy();
    check('maker words: all three cost lines', texts, { cost: true, costPlan: true, costNone: true });
    check('maker words: a file without a name gets the app\'s word', saved, '-fileName-.json');
    check('maker words: nothing seen or heard is left without the app\'s word', [...left], []);
    check('maker words: the walk saw the boxes, the choices and the list', ['«head:»', '«faceFront:»', '«faceWide:»', '«faceBeak:»', '«marked:»', '«drawn:»', '«noneSlot:»', '«slotWhy:'].filter((t) => ![...said].some((x) => x.startsWith(t))), []);

    /* Values go where the app's words put them. */
    reply = (s) => url(s === 'mouths' ? mouths(true) : sheets[s]);
    const set = UI.maker(host, Object.assign({}, give, { price: .5, words: { cost: 'C {n} {usd}', goes: 'G {provider}', bill: '{goes} | {cost}', provider: 'P', drawing: '{i}/{n} {name}', sheetMouths: 'M', slotWhy: '{why} ({from})', own: 'O', whyFew: 'F {n}', failed: 'X {why}' } }));
    await set.picture(url(p)); set.marks = marks(); await tick(150); [...host.querySelectorAll('button')].find((b) => b.textContent === 'Draw better parts').click();
    const bill = host.querySelector('.ui-maker__bill p').textContent; reply = () => new Promise(() => {}); set.draw(['mouths']); const line = host.querySelector('[role="status"]').textContent; [...host.querySelectorAll('button')].find((b) => b.textContent === 'Stop').click();
    reply = () => url(mouths(true)); await set.draw(['mouths']); const row = [...host.querySelectorAll('.ui-maker__slots span')].pop().textContent;
    reply = () => { throw new Error('busy'); }; await set.draw(['mouths']);
    check('maker words: placeholders are filled', [bill, line, row, host.querySelector('[role="status"]').textContent], ['G P | C 4 2.00', '1/1 M', 'F 2 (O)', 'X busy']);
    set.destroy();
  }
  if (w && env.done) env.done(w);
};
