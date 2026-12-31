/* Checks of the parts maker and finder, and of the bent picture the stage draws: the sums on a made-up drawing, the models on
   a real one, then the tool with a stand-in for the finder and the services. tests/runtime.html runs them after
   tests/parts-stage.js, with the same env. */
window.partsMaker = async function (env) {
  'use strict';
  const { check, tick, load } = env;
  const N = 300, SKIN = [242, 192, 158], BACK = [120, 170, 210], RED = [150, 50, 60], DARK = [40, 30, 40];
  let w, d, UI, M;
  const open = async (body, before) => { if (w && env.done) env.done(w); w = await load(body, { parts: ['stage', 'maker', 'finder', 'faces'], css: ['stage', 'maker'], before }); d = w.document; UI = w.UIComponents; M = UI.maker.sums; };
  const oval = (cx, cy, rx, ry) => (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1;
  const paint = (p, test, c) => { for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (test(x + .5, y + .5)) { const i = (y * p.w + x) * 4; p.d.set([c[0], c[1], c[2], 255], i); } return p; };
  /* A face in flat colours: eyes at (110, 120) and (190, 120), a mouth line at y 200. */
  const drawing = () => { const p = { w: N, h: N, d: new Uint8ClampedArray(N * N * 4) }; paint(p, () => true, BACK); paint(p, oval(150, 150, 95, 115), SKIN); [110, 190].forEach((x) => { paint(p, oval(x, 120, 20, 16), DARK); paint(p, oval(x, 120, 17, 13), [255, 255, 255]); paint(p, oval(x, 120, 8, 9), DARK); }); return paint(p, (x, y) => x > 115 && x < 185 && Math.abs(y - 200) < 2, RED); };
  const url = (p) => { const c = d.createElement('canvas'); c.width = p.w; c.height = p.h; const g = c.getContext('2d'), m = g.createImageData(p.w, p.h); m.data.set(p.d); g.putImageData(m, 0, 0); return c.toDataURL(); };
  const TAPS = { eyes: [[112, 121], [188, 119]], mouth: [150, 201] }, near = (a, b, by) => a.every((v, i) => Math.abs(v - b[i]) <= by);

  /* ---- The sums ---- */
  await open('<div id="host"></div>');
  const p = drawing(), face = M.faceFrom(p, TAPS);
  check('maker: three taps find the size of the eyes', face.eyes.map((e) => [near(e.from, [e.iris[0] - 21, 120], 5), near(e.up, [e.iris[0], 104], 5)].join()), ['true,true', 'true,true']);
  check('maker: ... and both corners of the mouth', [near(face.mouth.from, [116, 200], 6), near(face.mouth.to, [184, 200], 6)], [true, true]);
  check('maker: one eye, or none, is enough', [M.faceFrom(p, { eyes: [[110, 120]], mouth: null }).mouth, M.faceFrom(p, { eyes: [], mouth: [150, 200] }).eyes.length], [null, 0]);
  const alpha = M.backOf(p); check('maker: a plain background goes, the character stays', [alpha[5 * N + 5], alpha[150 * N + 150], alpha[120 * N + 110]], [0, 1, 1]);
  const noisy = drawing(); for (let i = 0; i < noisy.d.length; i += 4) if ((i / 4) % 7 < 3) noisy.d.fill(20, i, i + 3); check('maker: a busy one is left alone', M.backOf(noisy), null);
  /* In layers: a striped place with somebody in it, and a tail that comes in from the side. */
  const stripes = (x) => (x % 40 < 20 ? [60, 90, 120] : [150, 120, 90]), place = (more) => { const q = { w: N, h: N, d: new Uint8ClampedArray(N * N * 4) }; for (let x = 0; x < N; x += 20) paint(q, (u) => u >= x && u < x + 20, stripes(x).map((v) => v + more)); return q; };
  const here = place(0), body = (x, y) => oval(150, 150, 95, 115)(x, y) || (y > 200 && Math.abs(x - 150) < 60), tail = (x, y) => x < 24 && y > 180; paint(here, body, SKIN); paint(here, tail, DARK); const cover = Float32Array.from({ length: N * N }, (_, k) => (body(k % N + .5, (k / N | 0) + .5) || tail(k % N + .5, (k / N | 0) + .5) ? 1 : 0));
  const room = M.roomOf(here, place(12), cover), px = (q, x, y) => [...q.d.slice((y * q.w + x) * 4, (y * q.w + x) * 4 + 3)]; check('maker: the place behind is the picture where it shows and what was painted elsewhere, in the light of the picture', [px(room, 290, 10), near(px(room, 150, 150), stripes(150), 3), near(px(room, 105, 260), stripes(105), 3)], [stripes(290), true, true]);
  check('maker: behind a plain one its own colour goes on', near(px(M.roomOf(p, { d: null }, alpha), 150, 150), BACK, 3), true);
  const loose = M.looseOf(cover, N, N, [150, 100]); check('maker: a tail beside the character is a part of its own, held where the picture cuts it off', [loose.parts.length, loose.parts[0].box[0], loose.parts[0].at[1] > 290, loose.parts[0].tip[1] < 190, loose.main[250 * N + 10], loose.main[150 * N + 150]], [1, 0, true, true, 0, 1]);
  const rim = { w: 2, h: 1, d: new Uint8ClampedArray([130, 130, 130, 255, 60, 60, 60, 255]) }; check('maker: a hair at the edge keeps its own colour, not the wall', px(M.liftedFrom(rim, [.5, 1], { d: new Uint8ClampedArray(8).fill(200) }), 0, 0), [60, 60, 60]);
  check('maker: an answer in thousandths, wrapped in words, is read', M.read('<think>x</think>Here: ```{"eyes": [[400, 300], [600, 300]], "mouth": [500, 700]}```', 200, 100), { eyes: [[80, 30], [120, 30]], mouth: [100, 70] });
  let said = ''; try { M.read('I cannot help with that.', 9, 9); } catch (e) { said = e.uiWord; } check('maker: an answer without a face is an error with a reason', said, 'notRead');

  /* ---- The picture, bent ---- */
  const picture = await new Promise((ok) => { const i = new w.Image(); i.onload = () => ok(i); i.src = url(p); });
  const bentWay = (r) => { r.parts[0].art.face.speaks = 'bent'; return r; }, { rig, notes } = UI.stage.check(bentWay(M.bentRig(picture.src, p, Object.assign({}, face, { bones: [{ at: [60, 150], tip: [20, 60], how: 'waves' }] }), { name: 'Flat' }))), doll = UI.stage.sums.puppet(rig, { picture });
  check('stage: a face on a picture is understood', [notes, doll.lips, ['lids', 'head.turn', 'wave', 'voice'].every(doll.has)], [[], true, true]);
  const sheet = d.createElement('canvas'); sheet.width = sheet.height = N; const g = sheet.getContext('2d', { willReadFrequently: true }), F = rig.focus, at = (x, y) => Array.from(g.getImageData(Math.round((x - F.x) / F.w * N + N / 2), Math.round((y - F.y) / F.w * N + N / 2), 1, 1).data).slice(0, 3);
  const pose = (ch, mouth = 'closed') => { doll.reset(); return doll.draw(g, N, { ch, art: {}, hide: {}, order: {}, mask: {}, mouth }, 0, true); };
  pose({}); check('stage: at rest it is the picture itself', [near(at(110, 120), DARK, 12), near(at(150, 60), SKIN, 12)], [true, true]);
  pose({ lids: 1 }); check('stage: the eyes close', near(at(110, 116), SKIN, 14), true);
  pose({ wink: 1 }); check('stage: a wink closes one', [near(at(110, 120), DARK, 12), near(at(190, 116), SKIN, 14)], [true, true]);
  pose({}, 'open'); const inMouth = at(150, 206); check('stage: the mouth opens and is dark or red inside', [inMouth[1] < 130, near(at(110, 120), DARK, 12)], [true, true]);
  check('stage: the same moment is not drawn twice', doll.draw(g, N, { ch: {}, art: {}, hide: {}, order: {}, mask: {}, mouth: 'open' }, 0), false);
  const wrong = M.bentRig(picture.src, p, face, {}); wrong.parts[0].art.face = { head: 7, eyes: 'no' }; const flat = UI.stage.check(wrong);
  check('stage: a face that makes no sense leaves a still picture and a note', [flat.notes.length, !!flat.rig.parts[0].arts.rest.face], [1, false]);
  const wild = M.bentRig(picture.src, p, face, {}); Object.assign(wild.parts[0].art.face, { head: { x: NaN, y: 1e9, w: -5, h: 'x' }, bones: [{ at: [0, 0], tip: [0, 0] }, { at: [1, 1], tip: [50, 50], how: 'constructor' }] }); const tame = UI.stage.check(wild).rig.parts[0].arts.rest.face;
  check('stage: wild numbers are brought back', [tame.head.w > 0 && tame.head.x === tame.head.x, tame.bones.length, tame.bones[0].how], [true, 1, 'sways']);

  /* ---- The finder: the real models on a picture ---- */
  const finder = UI.finder({ from: '../vendor/face-finder/' }), pip = await new Promise((ok) => { const i = new w.Image(); i.onload = () => ok(i); i.src = UI.stage.rigs.pip.images.picture; }), got = await finder.face(pip), known = UI.stage.rigs.pip.parts[0].art.face;
  check('finder: it finds the eyes and the mouth of a drawn man', got && [near(got.eyeL.iris, known.eyes[0].iris, 8), near(got.mouth.from, known.mouth.from, 10), near(got.chin, known.mouth.chin, 12)], [true, true, true]);
  check('finder: a plain field is no face', await finder.face((() => { const c = d.createElement('canvas'); c.width = c.height = 64; c.getContext('2d').fillRect(0, 0, 64, 64); return c; })()), null);
  /* Success must not drop: the ready people are found by themselves, where their maker set the points; two in one picture are two. */
  const cast = ['tomas', 'amara', 'mira', 'pip'], shots = {}, lost = []; for (const name of cast) {
    const rig = UI.stage.rigs[name], art = rig.parts[0].art, [x0, y0, wide] = art.at, i = shots[name] = new w.Image(); i.src = rig.images.picture; await i.decode(); const k = i.width / wide, at = (q) => [(q[0] - x0) * k, (q[1] - y0) * k], one = await finder.find(i), unit = Math.hypot(...[0, 1].map((n) => (art.face.eyes[1].iris[n] - art.face.eyes[0].iris[n]) * k)) * .18;
    if (!one || one.hidden || !near(one.eyeL.iris, at(art.face.eyes[0].iris), unit) || !near(one.eyeR.iris, at(art.face.eyes[1].iris), unit) || !near(one.mouth.from, at(art.face.mouth.from), unit * 1.3) || Math.abs(one.angle.tilt) > 8 || Math.min(...one.sure.eyes, one.sure.mouth) < .4) lost.push(name);
  }
  check('finder: every ready person is found without a tap, upright and sure', lost, []);
  const pairOf = d.createElement('canvas'), pg = pairOf.getContext('2d'); pairOf.width = 1200; pairOf.height = 600; pg.drawImage(shots.tomas, 0, 0, 600, 600); pg.drawImage(shots.amara, 600, 0, 600, 600);
  const both = await finder.find(pairOf), onRight = await finder.find(pairOf, { at: [900, 300] }), onLeft = await finder.find(pairOf, { at: [300, 300] });
  check('finder: two people are two faces, and each can be asked for', [both.all.length, onLeft.nose[0] < 600, onRight.nose[0] > 600], [2, true, true]);
  let missing = ''; try { await UI.finder({ from: 'nowhere/' }).face(pip); } catch (e) { missing = e.message; } check('finder: models that are not there are an error with a reason', /could not be loaded/.test(missing), true);

  /* ---- The tool ---- */
  const host = d.getElementById('host'), $ = (s) => host.querySelector(s), phase = () => $('.ui-maker').dataset.uiPhase, until = async (test) => { for (let i = 0; i < 200 && !test(); i++) await tick(20); return !!test(); };
  const marked = Object.fromEntries(Object.keys(UI.maker.words).map((k) => [k, '«' + k + (UI.maker.words[k].match(/\{\w+\}/g) || []).map((x) => ':' + x).join('') + '»'])), press = (k) => [...host.querySelectorAll('button')].find((b) => b.textContent.startsWith('«' + k)).click();
  const field = () => $('.ui-maker__field'), tap = (x, y) => { const b = field().getBoundingClientRect(); field().dispatchEvent(new w.MouseEvent('click', { bubbles: true, clientX: b.left + x / N * b.width, clientY: b.top + y / N * b.height })); };
  let accepted = null, asked = null, reply = () => { throw new Error('busy'); };
  const tool = UI.maker(host, { words: marked, name: '../Rob in', provider: 'P', price: .5, finder: { face: async (i, hint) => null }, look: async () => ({ eyes: [[.36, .4], [.63, .4]], mouth: [.5, .67] }), edit: async (q) => { asked = q; return reply(); }, create: async (q) => { asked = q; return url(p); }, onAccept: (made) => { accepted = made; } });
  check('maker: it starts by saying what to do', [phase(), $('.ui-maker__start strong').textContent], ['empty', '«drop»']);
  await tool.picture(url(p)); check('maker: no face found asks for taps, and says so', [phase(), $('.ui-maker__task').textContent, $('.ui-maker__taps p').textContent], ['tap', '«tapEye»', '«tapHelp»']);
  tap(112, 121); check('maker: ... one after the other', $('.ui-maker__task').textContent, '«tapEye2»'); tap(188, 119); tap(150, 201);
  check('maker: after the third there is a character', [await until(() => tool.made && phase() === 'ready'), tool.face.eyes.length, await until(() => tool.stage && tool.stage.supports().rig), tool.stage.supports().lips], [true, 2, true, false]);
  await until(() => $('.ui-maker__says').textContent); check('maker: and it says hello by itself', $('.ui-maker__says').textContent.includes('«helloStill»'), true);

  const dot = $('.ui-maker__dot[data-ui-kind=main]'), was = tool.face.eyes[0].iris[0]; dot.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); check('maker: an arrow key moves the chosen dot', tool.face.eyes[0].iris[0] > was, true);
  press('addPiece'); tap(60, 150); tap(20, 60); await until(() => tool.made.rig.parts[0].arts.rest.face.bones.length);
  check('maker: two taps add a piece that moves', [tool.made.rig.parts[0].arts.rest.face.bones[0].how, $('.ui-maker__extras select').value], ['sways', 'sways']);
  const how = $('.ui-maker__extras select'); how.value = 'wags'; how.dispatchEvent(new w.Event('change')); await until(() => tool.made.rig.parts[0].arts.rest.face.bones[0].how === 'wags'); check('maker: how it moves is a choice', tool.made.rig.parts[0].arts.rest.face.bones[0].how, 'wags');
  tool.extras.list = tool.extras.list.concat({ at: [150, 50], wide: 40, ratio: 2, url: url(p), how: 'goes' }); how.dispatchEvent(new w.Event('change')); await until(() => tool.made.rig.parts.length === 3); check('maker: a picture on top is a part of its own that goes with the head', tool.made.rig.parts.map((x) => x.id), ['face', 'on-1', 'top-1']);
  const cut = [...host.querySelectorAll('.ui-maker__set input[type=checkbox]')][3]; cut.checked = true; cut.dispatchEvent(new w.Event('change')); await until(() => /^data:image\/(webp|png)/.test(tool.made.rig.images.picture)); check('maker: the background can go', /^data:image\/(webp|png)/.test(tool.made.rig.images.picture), true);
  press('use'); check('maker: what is handed over is whole and clean', [accepted.rig.format, UI.stage.check(accepted.rig, { dataOnly: true }).notes], ['forge-rig', []]);

  press('front'); const bill = $('.ui-maker__bill p').textContent; check('maker: nothing is sent before it was said', [asked, bill], [null, '«cost:0.50» «goesTo:P»']); press('go');
  await until(() => $('.ui-maker__note').hasAttribute('data-ui-bad')); check('maker: a failed drawing says why and keeps the character', [$('.ui-maker__note').textContent, phase(), asked.pictures.length], ['«failed:busy»', 'ready', 1]);
  check('maker: a service can do the taps', [await tool.ask(), await until(() => phase() === 'ready')], [true, true]);
  for (const [bad, word] of [['javascript:alert(1)', '«notPicture»'], ['data:image/png;base64,bad!', '«cantOpen»']]) { await tool.picture(bad); check('maker: a bad picture is told apart: ' + word, $('.ui-maker__note').textContent, word); }
  const left = []; host.querySelectorAll('button, label, p, strong, option, [aria-label]').forEach((n) => { if (n.closest('.ui-maker__stage')) return; [n.childElementCount ? '' : n.textContent, n.getAttribute('aria-label') || ''].forEach((t) => { if (/[a-z]/i.test(t) && !t.includes('«')) left.push(t); }); }); check('maker: every text is the app\'s', left, []);
  await tool.picture(url(p)); tap(112, 121); await tool.picture(url(p)); check('maker: a new picture starts the questions over', [$('.ui-maker__task').textContent, host.querySelectorAll('.ui-maker__dot').length], ['«tapEye»', 0]);
  field().dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); check('maker: Enter taps too', $('.ui-maker__task').textContent, '«tapEye2»');
  /* What was found is a person, but it is a cat: the button looks for an animal, and only then for a finger. */
  const people = await finder.face(pip), animal = { eyes: [[110, 120], [190, 120]], mouth: [150, 200], ears: [[80, 40], [220, 40]], agree: .03 }; let pets = 0;
  tool.destroy(); const cat = UI.maker(host, { finder: { face: async () => people, pet: async () => { pets++; return animal; } } }); await cat.picture(url(p)); check('maker: a clear face is not taken for an animal', [pets, cat.extras.list.length], [0, 0]);
  [...host.querySelectorAll('button')].find((b) => b.textContent === UI.maker.words.wrong).click(); await until(() => cat.extras.list.length); check('maker: "not right" finds the animal, and its ears twitch', [pets, cat.extras.list.map((x) => x.how)], [1, ['twitches', 'twitches']]);
  [...host.querySelectorAll('button')].find((b) => b.textContent === UI.maker.words.wrong).click(); await until(() => phase() === 'tap'); check('maker: ... and pressed again it asks for taps', phase(), 'tap');
  /* A picture shared from an app: the bar with its name is no part of it, a plain background is no bar. */
  /* What the finder is not sure of: a coat in the colour of the part it knows is filled, a fence in another colour is not. */
  const cloth = drawing(); paint(cloth, () => true, [120, 170, 220]); paint(cloth, (x, y) => x > 60 && x < 200 && y > 60, [30, 100, 75]); paint(cloth, (x, y) => x >= 200 && y > 200, [235, 235, 230]);
  const half = { size: 64, data: Float32Array.from({ length: 4096 }, (_, k) => { const x = (k % 64) / 64 * cloth.w, y = (k >> 6) / 64 * cloth.h; return x > 66 && x < 194 && y > 66 ? (x > 150 ? .4 : 1) : .02; }) }, whole = M.spread(cloth, M.filled(cloth, half)), of = (x, y) => Math.round(whole[y * cloth.w + x] * 10) / 10;
  check('maker: a coat the finder is not sure of is filled, a fence beside it is not', [of(100, 150), of(180, 150), of(225, 230), of(20, 20)], [1, 1, 0, 0]);
  /* A round head with two pointed ears, and one with two round buns lower down. */
  const headOf = (more) => Float32Array.from({ length: 200 * 200 }, (_, k) => { const x = k % 200, y = (k / 200) | 0; return Math.hypot(x - 100, (y - 110) * .9) < 60 || more(Math.abs(x - 100), y) ? 1 : 0; }), who = { head: { x: 100, y: 110, w: 120, h: 130 }, eyes: [{ iris: [78, 115] }, { iris: [122, 115] }] }, box = { w: 200, h: 200 };
  const eared = M.earsOn(box, headOf((x, y) => y > 20 && y < 90 && Math.abs(x - 45) < (y - 20) * .3), who); check('maker: pointed ears on a head are found, buns are not', [eared.map((e) => [e.how, Math.abs(e.tip[0] - 100) > 40 && e.tip[1] < 26]), M.earsOn(box, headOf((x, y) => Math.hypot(x - 52, y - 60) < 22), who)], [[['perks', true], ['perks', true]], []]);
  check('maker: all of a tall picture', M.bentRig('', { w: 100, h: 300, d: new Uint8ClampedArray(120000).fill(200) }, { head: { x: 50, y: 40, w: 40, h: 50 }, neck: [50, 70], eyes: [], mouth: null }, { full: true }).focus, { x: 50, y: 150, w: 300, face: 0 });
  const barred = drawing(); paint(barred, (x, y) => y > 262, [36, 36, 36]); paint(barred, (x, y) => y > 272 && y < 288 && x > 30 && x < 120 && x % 9 < 5, [240, 240, 240]); check('maker: a bar under the picture is seen, a plain background is not one', [M.barsOf(barred), M.barsOf(drawing())], [[0, 38], [0, 0]]);
  /* A service shows where the face is: by numbers, or by dots it paints on the picture, which comes back a little larger and moved. */
  cat.destroy(); const truth = { eyes: [[110, 120], [190, 120]], mouth: [[115, 200], [185, 200]] }, sent = [], painted = async (q) => {
    sent.push(q.name); const i = new w.Image(); i.src = q.image; await i.decode(); const c = d.createElement('canvas'), g = c.getContext('2d'), [A, B] = q.prompt.match(/#[0-9A-F]{6}/g); c.width = c.height = 320; g.translate(3, -2); g.scale(320 / N * 1.01, 320 / N * 1.01); g.drawImage(i, 0, 0); [[truth.eyes, A], [truth.mouth, B]].forEach(([l, colour]) => l.forEach(([x, y]) => { g.fillStyle = colour; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); })); return c.toDataURL();
  };
  const right = (t) => t.face && [near(t.face.eyes[0].iris, truth.eyes[0], 4), near(t.face.eyes[1].iris, truth.eyes[1], 4), near(t.face.mouth.from, truth.mouth[0], 6), near(t.face.mouth.to, truth.mouth[1], 6)];
  const blind = { face: async () => null, find: async () => null }, artist = { name: 'P', can: { edit: true }, parallel: 1, price: .04, edit: painted, create: painted };
  let asks = UI.maker(host, { finder: blind, painter: artist }); await asks.picture(url(p)); check('maker: a service is offered beside the taps, and nothing is sent before a press', [sent.length, phase(), !$('.ui-maker__bill').hidden], [0, 'tap', true]);
  $('.ui-maker__bill button').click(); await until(() => asks.face); check('maker: dots on the picture show the face', [sent, right(asks)], [['dots'], [true, true, true, true]]); asks.destroy();
  const vision = (answer) => async () => { sent.push('look'); return answer; }, share = (l) => l.map((q) => q.map((v) => v / N)), good = { kind: 'animal', eyes: share(truth.eyes), mouth: share(truth.mouth), chin: [.5, .85], line: true };
  sent.length = 0; asks = UI.maker(host, { finder: blind, painter: artist, point: 'auto', look: vision(good) }); await asks.picture(url(p)); check('maker: asked by itself, a vision model shows the face and its chin, and nothing is drawn for it', [sent, right(asks), near(asks.face.mouth.chin, [150, 255], 1)], [['look'], [true, true, true, true], true]); asks.destroy();
  sent.length = 0; asks = UI.maker(host, { finder: blind, painter: artist, point: 'auto', look: vision({ eyes: [[.4, .1], [.6, .1]], mouth: [[.45, .02], [.55, .02]] }) }); await asks.picture(url(p));
  check('maker: a mouth above the eyes is refused, and the taps come', [sent, asks.face, phase()], [['look'], null, 'tap']); asks.destroy();
  /* By default nothing is asked while the finder is unsure, until the picture is sent for its mouth. */
  const doubtful = Object.assign({}, await finder.find(pip), { seen: .6 }); sent.length = 0; asks = UI.maker(host, { styles: false, finder: { find: async () => doubtful, face: async () => null }, painter: Object.assign({}, artist, { edit: async (q) => { sent.push(q.name); throw Object.assign(new Error('spent'), { kind: 'plan' }); } }), look: vision(good) }); await asks.picture(url(p));
  const before = sent.slice(), talkOn = $('.ui-maker__talks button'); talkOn.click(); await until(() => sent.length > 1); check('maker: before the mouth of a doubtful face is drawn, its place is asked for', [before, sent.slice(0, 2)], [[], ['look', 'round']]); asks.destroy();
  sent.length = 0; asks = UI.maker(host, { finder: blind, painter: artist, point: 'auto', look: async () => { sent.push('look'); throw Object.assign(new Error('spent'), { kind: 'plan' }); } }); await asks.picture(url(p)); check('maker: when the plan is spent nothing more is asked, and the taps come', [sent, phase()], [['look'], 'tap']); asks.destroy();
  /* A search that takes long: the taps are there meanwhile, the face still counts when it comes, and a tap ends the search. */
  let come; const slowly = { find: () => new Promise((ok) => { come = ok; }), face: async () => null }; asks = UI.maker(host, { finder: slowly }); let brought = asks.picture(url(p)); await until(() => come); check('maker: it says at once what it does', [phase(), $('.ui-maker__note').textContent], ['busy', UI.maker.words.finding]);
  await tick(3100); check('maker: after three seconds the taps are offered while it looks on', [phase(), asks.busy, $('.ui-maker__taps p').textContent], ['tap', true, UI.maker.words.tapEarly]); come(Object.assign({}, await finder.find(pip))); await brought; await until(() => asks.face); check('maker: ... and the face it finds is taken', phase(), 'ready');
  come = null; brought = asks.picture(url(p)); await until(() => come); await tick(3100); tap(112, 121); check('maker: ... unless a finger was first', [asks.busy, $('.ui-maker__task').textContent], [false, UI.maker.words.tapEye2]); come(null); await brought; check('maker: ... then the search says nothing more', $('.ui-maker__task').textContent, UI.maker.words.tapEye2); asks.destroy();
  /* Several faces: the main one is taken, the others are small pictures to press. */
  const crowd = UI.maker(host, { finder }); await crowd.picture(pairOf.toDataURL()); await until(() => crowd.made); const heads = [...host.querySelectorAll('.ui-maker__head')], centre = () => crowd.from[0] + crowd.face.head.x * crowd.from[2], was2 = centre(); heads.find((b) => b.getAttribute('aria-pressed') === 'false').click(); await until(() => crowd.face && phase() === 'ready' && (centre() > 600) !== (was2 > 600));
  check('maker: with several faces another one can be pressed', [heads.length, (centre() > 600) !== (was2 > 600), host.querySelectorAll('.ui-maker__head[aria-pressed=true]').length], [2, true, 1]);
  const clip = new w.DataTransfer(); clip.items.add(new w.File([await (await w.fetch(url(p))).blob()], 'x.png', { type: 'image/png' })); const pasted = new w.ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: clip }); d.body.dispatchEvent(pasted); check('maker: a picture pasted anywhere on the page is taken', [pasted.defaultPrevented, await until(() => phase() === 'ready')], [true, true]);
  crowd.destroy();
  /* A picture with a place in it: the place is painted and the character cut out along with its faces, without being asked for. */
  const asked2 = [], layered = { name: 'P', parallel: 1, can: { edit: true, cut: true }, edit: async (q) => { asked2.push(q.name); return q.name === 'scene' ? url(place(0)) : url(here); }, cut: async (q) => { asked2.push('cut'); const q2 = { w: N, h: N, d: here.d.slice() }; for (let k = 0; k < cover.length; k++) q2.d[k * 4 + 3] = 255 * cover[k]; return url(q2); } };
  const inPlace = UI.maker(host, { finder: { find: async () => null, face: async () => null }, painter: layered }); await inPlace.picture(url(here)); inPlace.mark({ eyes: TAPS.eyes, mouth: TAPS.mouth }); await until(() => inPlace.made && $('.ui-maker__talks button')); check('maker: nothing is cut or painted before a press', asked2, []);
  $('.ui-maker__talks button').click(); await until(() => inPlace.made && inPlace.made.rig.images['loose-0']); const partsNow = inPlace.made.rig.parts.map((x) => [x.id, x.parent || '', x.z]);
  check('maker: the place, the character and its tail are parts of the character', [partsNow, asked2.filter((x) => x === 'scene' || x === 'cut')], [[['face', '', 0], ['scene', '', -20], ['by-0', 'face', -1], ['loose-0', 'by-0', -1]], ['scene', 'cut']]); inPlace.destroy();
  const slow = UI.maker(host, { finder: { face: () => new Promise(() => {}) } }); slow.picture(url(p)); await until(() => slow.busy && slow.el.hasAttribute('data-ui-picture')); [...host.querySelectorAll('button')].find((b) => b.textContent === 'Stop').click();
  check('maker: stopped while it looks for the face, it asks for taps', [phase(), $('.ui-maker__task').textContent], ['tap', 'Tap the middle of an eye']); slow.destroy();
  check('maker: it leaves nothing behind', host.childElementCount, 0);
  if (w && env.done) env.done(w);
};
