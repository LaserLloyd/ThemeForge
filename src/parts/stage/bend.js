  /* ---- A picture that moves: the face on it is bent, and nothing is cut out or drawn over ----
     An `art` with a `face` says where the eyes, the mouth and the chin are on its picture. This file works out the numbers of a moment
     and hands them to the program in paint.js. */

  /* One hidden canvas draws every face on the page; a browser gives only a few of these. */
  let bench = null;
  function bender() {
    if (bench && !bench.gl.isContextLost()) return bench; if (bench && bench.waits) return null;
    const canvas = canvasOf(16, 16), gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false }); if (!gl) throw flaw('canvas', 'this browser cannot move a picture');
    const compile = (type, text) => { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw flaw('canvas', 'the face program: ' + gl.getShaderInfoLog(s)); return s; };
    const program = gl.createProgram(); gl.attachShader(program, compile(gl.VERTEX_SHADER, BEND_PLACE)); gl.attachShader(program, compile(gl.FRAGMENT_SHADER, BEND_PAINT)); gl.linkProgram(program); if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) throw flaw('canvas', 'the face program: ' + gl.getProgramInfoLog(program)); gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); const at = gl.getAttribLocation(program, 'at'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    const places = new Map(), place = (name) => { if (!places.has(name)) places.set(name, gl.getUniformLocation(program, name)); return places.get(name); };
    ['picture0', 'picture1', 'picture2', 'picture3', 'shut', 'figure', 'sheet0', 'sheet1', 'sheet2', 'pieces', 'sides', 'shifts', 'heights'].forEach((name, i) => gl.uniform1i(place(name), i));
    const mine = bench = { canvas, gl, place, skins: new WeakMap(), waits: false };
    /* The browser may take the graphics card away for a while: then faces stand still, and go on when it is back. */
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); mine.waits = true; }); canvas.addEventListener('webglcontextrestored', () => { if (bench === mine) bench = null; });
    return mine;
  }
  /* A picture on the card, in one of the program's places. A sheet of shut eyes hangs on its picture (whose), so both go together. */
  function skinOf({ gl, skins }, unit, image, whose) {
    gl.activeTexture(gl.TEXTURE0 + unit); let skin = skins.get(image); if (skin) { gl.bindTexture(gl.TEXTURE_2D, skin.on); return; }
    skin = { on: gl.createTexture(), with: [] }; skins.set(image, skin); if (whose && skins.has(whose)) skins.get(whose).with.push(image);
    gl.bindTexture(gl.TEXTURE_2D, skin.on); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !whose);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image); if (!whose) gl.generateMipmap(gl.TEXTURE_2D);
    [[gl.TEXTURE_MIN_FILTER, whose ? gl.LINEAR : gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v));
  }

  /* A map of shifts (deform.js), new for every picture. */
  function mapOf({ gl, skins }, unit, map, whose, kind = ['RG16F', 'RG']) {
    gl.activeTexture(gl.TEXTURE0 + unit); let skin = skins.get(map); if (!skin) { skin = { on: gl.createTexture(), with: [] }; skins.set(map, skin); if (skins.has(whose)) skins.get(whose).with.push(map); gl.bindTexture(gl.TEXTURE_2D, skin.on); [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v)); } else gl.bindTexture(gl.TEXTURE_2D, skin.on);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl[kind[0]], map.width, map.height, 0, gl[kind[1]], gl.FLOAT, map.data);
  }

  /* The card keeps a copy of each picture. It is given back when a character goes; if it is drawn again, it is copied again. */
  function forget(image) { const skin = bench && bench.skins.get(image); if (skin) { bench.gl.deleteTexture(skin.on); bench.skins.delete(image); skin.with.forEach(forget); } }

  /* What a bent face can do, by the names of the channels. */
  const bends = (f) => ['head.turn', 'head.tilt', 'head.nod', 'body.lean', 'body.rise', 'breath'].concat(f.bones.length ? ['wave', 'voice'] : [], f.eyes.length ? ['eyes.x', 'eyes.y', 'lids', 'wink', 'brows.lift', 'brows.tilt'] : [], f.mouth ? ['voice'] : [], f.strips && f.strips.turn ? ['head.around'].concat(plain(f.strips.turn.lids) ? ['lids.around'] : []) : []);
  const QUIET = ['closed', 'sil', 'smile', 'frown'];
  /* Which look a mood takes, where the character has no picture of the mood itself, and how much of it. */
  const LIKE = { relaxed: ['happy', .5], concerned: ['sad', .6] };

  /* bend(art, size): one face. pose(moment, dt) works out its numbers and gives a word for them, so that nothing is drawn twice;
     paint(ctx, pictures, W, base, alpha) draws it. pictures may still be growing: sheets of frames come last. */
  function bend(art, size, pictures) {
    const f = art.face, h = f.head, set = {}, shares = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255), T = f.takes;
    const long = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]), headTurn = h.turn * PI / 180;
    const eyeIn = (e) => { const at = frameOf(e.from, e.to), up = max(.06, -inFrame(e.up, at)[1]), down = max(.06, inFrame(e.down, at)[1]), brow = e.brow ? inFrame(e.brow, at) : [0, -up - 1]; return { at, up, down, brow, iris: e.iris ? inFrame(e.iris, at) : [0, 0], reach: clamp(-brow[1] - up - .25, .08, 1.1), side: at[0] < h.x ? -1 : 1, lid: e.lid ? shares(e.lid).concat(1) : [0, 0, 0, 0], lash: shares(e.lash) }; };
    const eyes = f.eyes.map(eyeIn);

    /* The mouth of the picture, and how far it can go. A mouth from ear to ear has nowhere to go: it gets little wider or rounder. */
    const m = f.mouth, at = m && frameOf(m.from, m.to), rest = m && mouthIn(m, at), open = m && rest[5] + rest[6] > .06, chin = m && rest[7] - rest[4] - rest[6], most = m && max(min(.82, chin * .6), min(1.4, chin * .28)) * m.open;
    const edge = m ? clamp((h.w / 2 - abs(at[0] - h.x)) / long(m.from, m.to) * 1.5, 1.35, 2.4) : 2.3;          // its pull ends before the outline of the head
    const narrow = m ? clamp((.8 - long(m.from, m.to) / h.w) / .4, .12, 1) : 1, wider = (n) => max(1 / (1 + .45 * (edge - 1)), 1 + n * narrow);
    /* Pictures of the mouth, by the names of the mouths, each measured in the frame of the picture's own. */
    const shots = m ? Object.keys(T.mouth).map((name) => ({ name, take: T.mouth[name], own: mouthIn(T.mouth[name].mouth, at), on: 0 })) : [];
    /* Whole other faces: the looks, and the head turned. */
    const other = (take, side) => { const mm = take.mouth, own = m && (mm ? frameOf(mm.from, mm.to) : at); return { take, side, marks: marksOf(f, take, side), at: own, own: m && (mm ? mouthIn(Object.assign({ chin: null }, mm), own) : rest), shows: !!mm, eyes: (take.eyes.length === eyes.length ? take.eyes : f.eyes).map((e, i) => Object.assign(eyeIn(e), { side: eyes[i].side })) }; };
    const looks = Object.fromEntries(Object.keys(T.looks).map((k) => [k, other(T.looks[k], 0)])), turns = Object.fromEntries(Object.keys(T.turns).map((k) => [k, other(T.turns[k], k === 'left' ? -1 : 1)]));

    const lifts = .35 + .65 * narrow;
    const same = (q) => abs(q[0] - rest[0]) + abs(q[1] - rest[1]) + abs(q[3] - rest[3]) < .01;
    /* Which picture a sound uses: its own or the nearest there is, so that drawn mouths and painted ones do not take turns. */
    const homes = {}, home = (k) => { if (!own(homes, k)) { const shape = VISEMES[k], near = shape && [shape].concat(INSTEAD[shape] || [], 'open', 'wide').find((n) => !QUIET.includes(n) && shots.some((s) => s.name === n)); homes[k] = QUIET.includes(k) || k === 'PP' ? '' : near || shape; } return homes[k]; };
    /* What a mouth is spoken with: its strip ('strip'), else its pictures ('drawn'), else what the file says: 'still' keeps it shut, 'bent', which is
       also what a file means that says nothing, pulls the one picture open. */
    const plainly = shots.some((s) => !QUIET.includes(s.name)) ? 'drawn' : f.speaks === 'still' ? 'still' : 'bent';
    /* 'strip': the mouth plays pictures, as soon as its sheet is there and whole. */
    /* How far the eyes are above the mouth, in half mouths: between them a mood is parted into the eyes' picture and the mouth's. */
    const high = m && eyes.length ? max(.8, ...eyes.map((e) => -inFrame([e.at[0], e.at[1]], at)[1])) : 1.7;
    const strips = f.strips || {}, there = (name) => { const s = strips[name], i = s && pictures && pictures[s.sheet]; return !!i && floor(num(i.naturalWidth) / s.cell[0]) * floor(num(i.naturalHeight) / s.cell[1]) >= s.count; }, graph = m && strips.mouth && graphOf(strips.mouth), walker = graph && walkerOf(graph), lidWay = strips.lids && (() => { const g = graphOf(strips.lids); return g.way(g.key('up'), g.key('down')); })();
    /* Moods that are played, by their names. */
    const moods = Object.fromEntries(Object.keys(strips).filter((k) => TAKES.looks.includes(k)).map((k) => [k, moodOf(strips[k], k)])); let glad = null; const around = strips.turn && aroundOf(strips.turn);
    const speaks = () => (graph && there('mouth') ? 'strip' : plainly);
    const pieced = !!f.pieces && !!pictures && !!pictures[f.pieces], bones = f.bones.slice().sort((a, b) => (pieced ? !!a.piece - !!b.piece : 0)).map((b, n) => ({ piece: pieced && b.piece, from: b.from, at: [b.at[0], b.at[1], b.tip[0] - b.at[0], b.tip[1] - b.at[1]], wide: b.wide / long(b.at, b.tip), more: ((l, r, end) => [r, end(l), end(r)])(b.wide / long(b.at, b.tip), (b.wide2 || b.wide) / long(b.at, b.tip), (w) => (b.soft ? w + b.soft / long(b.at, b.tip) : w * 1.9 + .1)), reach: clamp(h.h / long(b.at, b.tip), .3, 1.5), way: WAYS[b.how], swing: b.spring && swingOf(b, f, size), pin: b.how === 'stays' ? 1 : 0, mind: { n }, now: [0, 0],
      up: abs(b.tip[0] - b.at[0]) > long(b.at, b.tip) * .25 ? (b.tip[0] > b.at[0] ? -1 : 1) : b.at[0] < h.x ? 1 : -1 }));
    const soft = f.soft && f.soft.length ? softsOf(f.soft, f, size) : null; 
    const stirs = stirsOf();
    let stays = 0, kept = null, whole = false, mouth = null, words = 0, veil = 0, fronts = 1, spoke = 0, time = 0, face = null, near = 0, on = 0, shut = null, known = false, clear = false, figure = null, bright = 1, hued = 1, seam = null, more = 1;
    /* From here to there in about `long` seconds; at once when no time goes by. */
    const toward = (from, to, dt, span) => (dt > 0 ? from + (to - from) * (1 - exp(-dt / span)) : to);

    /* Which other face is due, how far it is on the way there (near) and how much of its picture is seen (on). The way is as slow as the
       movement; the picture changes in a moment, in the middle of the way, and never stands half and half. One face goes before the next comes. */
    /* Which mood is played from a sheet now: its name and how much of it. */
    const played = (moment) => { const l = moment.look, name = !l ? '' : moods[l.name] ? l.name : LIKE[l.name] && moods[LIKE[l.name][0]] ? LIKE[l.name][0] : ''; return name && there(name) ? [name, (name === l.name ? 1 : LIKE[l.name][1]) * num(l.much, 1)] : null; };
    function playMood(moment, dt) {
      const now = played(moment); if (now) { stays = moment.talks ? 0 : PACE.looks.linger; if (!glad || (glad[0] !== now[0] && !(set.mood && set.mood[3] > .05))) glad = now; else if (glad[0] === now[0]) glad = now; } else stays = moment.talks ? 0 : max(0, stays - max(0, dt));
      if (!glad) { set.mood = null; veil = words; return; } const on1 = now && now[0] === glad[0] ? now[1] : !now && stays > 0 && dt > 0 ? glad[1] : 0; const before = set.mood ? set.mood[3] : 0; set.mood = moods[glad[0]].step(max(0, num(dt)), { much: on1, laugh: now ? moment.laugh : null, words: !!moment.talks, free: !(dt > 0) || !walker || walker.open < .3, lids: num(moment.ch && moment.ch.lids) }).concat(glad[0]); veil = moment.talks ? words : min(before, set.mood[3]) < .5 ? 0 : min(veil, words); if (!on1 && set.mood[3] < .01 && set.mood[7] < .01) glad = null;
    }
    function otherFace(moment, v, dt) {
      const go = clamp(abs(v('head.turn')) * 1.25 - .08), turn = go > .03 && !(moment.talks && speaks() === 'strip') ? turns[v('head.turn') < 0 ? 'left' : 'right'] : null, like = moment.look && !(played(moment)) && (looks[moment.look.name] ? [moment.look.name, 1] : LIKE[moment.look.name]), look = like && looks[like[0]];
      if (!glad) stays = moment.talks ? 0 : look ? PACE.looks.linger : max(0, stays - max(0, dt)); if (look) kept = [look, like[1] * moment.look.much]; const lasts = !look && !glad && stays > 0 && dt > 0 && !moment.talks && kept, want = turn || look || (lasts ? kept[0] : null), far = turn ? go : look ? like[1] * moment.look.much : lasts ? kept[1] : 0; if (!(dt > 0) || !face) { if (face !== want) near = on = 0; face = want; }
      const due = face === want ? far : 0; whole = !moment.talks && (due > .3 || on > .02); near = toward(near, due, dt, face && face.side ? .05 : PACE.looks.go);
      const seen = near > (on > .5 ? .42 : .56) ? 1 : 0; on = dt > 0 ? clamp(on + clamp(seen - on, -dt / (face && face.side ? .05 : PACE.looks.change), dt / (face && face.side ? .05 : PACE.looks.change))) : seen; if (face !== want && near < .03 && on === 0) { face = want; near = 0; }
    }

    /* Which picture of the mouth is seen. All of them are bent to the shape of the moment, so one fades into the next while the mouth
       moves, and each stays for a moment (timing.js). What lies on top fades in or out; what lies below it is there at once. */
    let leads = null, since = 9;
    function turnsOver(seen, total, dt, fits) {
      const best = seen.slice().sort((a, b) => b.n - a.n)[0], mine = seen.find((x) => x.s === leads);
      const Q = PACE.takes, was = leads; since += max(0, dt); if (total < (leads ? Q.until : Q.from)) { if (since > Q.stay || !(dt > 0)) leads = null; } else if (!mine || (best.n > mine.n + .12 && (since > Q.stay || fits(leads) < .9 || !(dt > 0)))) leads = best.s; if (leads !== was) { since = 0; if (leads && was && fits(was) < .9) leads.on = max(leads.on, was.on); }          // the one that no longer fits hands over at once, or there would be a gap
      const step = dt > 0 ? dt / Q.change : 1, first = shots.indexOf(leads), above = shots.some((s, i) => s.on >= 1 && i > first);
      if (leads) leads.on = above ? 1 : min(1, leads.on + step);
      shots.forEach((s) => { if (s !== leads && (!leads || leads.on >= 1)) s.on = max(0, s.on - (first > shots.indexOf(s) ? 1 : step)); });
      const lit = shots.filter((s) => s.on > 0 && s !== leads).sort((a, b) => b.on - a.on); lit.slice(leads ? 1 : 2).forEach((s) => { s.on = 0; });
    }

    /* The mouth of the moment: a mixture of sounds becomes one shape, and says how much of each picture of the mouth is seen. */
    function lipsNow(moment, v, dt) {
      const mute = speaks() === 'still', calm = QUIET.includes(moment.mouth) ? moment.mouth : moment.look && moment.look.name === 'happy' ? 'smile' : moment.mien || 'closed', to = mute ? { [moment.talks ? moment.mien || 'closed' : calm]: 1 } : moment.lips || { [own(LOOKS, moment.mouth) ? moment.mouth : 'closed']: 1 }, span = mute ? .12 : !moment.lips ? .038 : .004, all = {};
      new Set(Object.keys(to).concat(mouth ? Object.keys(mouth) : [])).forEach((k) => { const n = toward(mouth ? mouth[k] || 0 : 0, to[k] || 0, mouth ? dt : 0, span); if (n > .003 && own(LOOKS, k)) all[k] = n; }); mouth = all;
      const names = Object.keys(all), sum = names.reduce((n, k) => n + all[k], 0) || 1, look = LOOKS.closed.map((_, i) => names.reduce((n, k) => n + LOOKS[k][i] * all[k], 0) / sum), quiet = names.reduce((n, k) => n + (QUIET.includes(k) ? all[k] : 0), 0) / sum;
      const mien = !mute && moment.mien && moment.lips && LOOKS[moment.mien]; if (mien) look[2] += mien[2] * .55 * (1 - (all[moment.mien] || 0) / sum);
      const heavy = !mute && moment.jaw !== null && moment.jaw !== undefined && !!moment.lips, loud = .72 + .4 * v('voice'), jaw = (heavy ? moment.jaw : look[0] * (look[0] > .4 ? loud : 1)) * more, shut = heavy ? num(moment.shut) : 0;
      /* A mouth that is open on the picture stays so while it is quiet, and has to close now and then to speak. */
      spoke = quiet < .9 ? 1 : max(0, spoke - max(0, dt) * 2); const close = open && jaw < .3 ? (1 - jaw / .3) * .96 * spoke : 0;
      /* A mouth that is open already need not open that much more. A round one hangs less in the middle. */
      const dropOf = (n) => max(0, n * most - (rest[5] + rest[6]) * (.6 + .4 * clamp((rest[5] + rest[6] - .4) * 4)) * (1 - close)), flat = (n) => clamp(rest[4] * .9 * max(0, n), -.14, .14) * narrow, bent = (own1) => { const drop = dropOf(jaw); return [0, look[2] * lifts, 0, wider(look[1]), own1[4] - flat(look[7]), own1[5] * (1 - close) + drop * look[3], own1[6] * (1 - close) + drop * (1 - look[3]), own1[7] + drop * .9 - own1[6] * close * .7]; };
      let shape = bent(rest); const layers = [], share = (s) => names.reduce((n, k) => n + (k === s.name || (home(k) === s.name && !QUIET.includes(k)) ? all[k] : 0), 0) / sum;
      if (face && face.shows && !face.side && quiet > 0) { const late = near * smooth(clamp((near - .4) / .6)); shape = mixed(shape, face.own, near * quiet * (1 - words)).map((v, i) => (i === 5 || i === 6 ? shape[i] + (face.own[i] - shape[i]) * late * quiet * (1 - words) : v)); }          // the lips part only once the other picture shows them so
      const seen = shots.map((s) => ({ s, n: share(s) })).filter((x) => x.n > .02).sort((a, b) => b.n - a.n).slice(0, 2).sort((a, b) => shots.indexOf(a.s) - shots.indexOf(b.s)), total = seen.reduce((n, x) => n + x.n, 0);
      if (total) {
        /* A picture of a wide mouth is often a shout. A quick "ee" takes only as much of its opening as the sound needs; asked for by its
           own name (wide), or for an "ah", a mouth is as it was drawn. */
        const needs = (s) => { let n = 0, all1 = 0; names.forEach((k) => { if (k !== s.name && home(k) !== s.name) return; const tall = s.own[5] + s.own[6]; n += all[k] * (heavy ? clamp(jaw / max(.05, LOOKS[k][0]) * (k === 'aa' ? 1 : clamp(LOOKS[k][0] * most * 1.2 / max(.05, tall), .4, 1)), .05, 1) : k === s.name ? 1 : k === 'aa' ? min(1, loud / .96) : clamp(LOOKS[k][0] * most * 1.2 / max(.05, tall), .4, 1)); all1 += all[k]; }); return all1 ? n / all1 : 1; };
        const goal = LOOKS.closed.map(() => 0); seen.forEach((x) => { const f = needs(x.s); x.s.own.forEach((v, i) => { goal[i] += (i === 5 || i === 6 ? v * f : i === 3 && x.s.name === 'wide' ? v * f + max(v, 1.08) * (1 - f) : i === 7 ? rest[7] + (v - rest[7]) * f : v) * x.n / total; }); });
        /* What the sounds without a picture ask for, and what those with one show, by their shares. */
        const rests = names.filter((k) => !seen.some((x) => k === x.s.name || home(k) === x.s.name)), left = rests.reduce((n, k) => n + all[k], 0), without = left > .001 ? LOOKS.closed.map((_, i) => rests.reduce((n, k) => n + LOOKS[k][i] * all[k], 0) / left) : LOOKS.closed, drop = dropOf(without[0] * more);
        shape = mixed([0, without[2] * lifts, 0, wider(without[1]), rest[4], rest[5] * (1 - close) + drop * without[3], rest[6] * (1 - close) + drop * (1 - without[3]), rest[7] + drop * .9 - rest[6] * close * .7], goal, min(1, total));
        look[7] *= 1 - total;
      }
      /* A picture of the mouth shows only while the mouth is about as open as in it: teeth that are drawn shut are not pulled over a yawn. */
      const fits = (s) => 1 - smooth(clamp(((shape[5] + shape[6]) / max(.14, s.own[5] + s.own[6]) - PACE.takes.wide[0]) / (PACE.takes.wide[1] - PACE.takes.wide[0]))); seen.forEach((x) => { x.n *= fits(x.s); });
      turnsOver(seen, seen.reduce((n, x) => n + x.n, 0), dt, fits);
      shots.filter((s) => s.on > 0).forEach((s) => layers.push({ shot: s, on: smooth(s.on) * (1 - smooth(clamp((shut - .55) / .45))) * fits(s) }));          // shut lips are those of the picture itself
      /* p, b, m: the lips meet while the jaw stays where it is, and press. */
      if (shut) { shape = shape.map((n, i) => (i === 5 || i === 6 ? n * (1 - shut) : i === 7 ? n - (n - rest[7]) * .55 * shut : n + (rest[i] - n) * .75 * shut)); look[7] = look[7] * (1 - shut) - num(moment.press); }
      const deep = shape[5] + shape[6]; set.lips = shape; set.shots = layers;
      /* tight: a grin from ear to ear says "oo" with its middle alone. */
      set.drawn = max(0, ...layers.map((l) => l.on)); set.more = [max(shut, 1 - (layers.length && layers.every((l) => same(l.shot.own)) ? 0 : min(1, total))) * (face && face.shows ? 1 - near * (face.side ? 1 : quiet * (1 - words)) : 1), clamp(m.nose, .25, 1.4), look[7] * narrow, edge]; set.tight = 1 - .62 * max(0, look[7]) * (1 - narrow); set.paint = [min(.24, deep * .46) * look[4], min(.16, deep * .24) * look[5] * clamp(deep * 3), .2 + .5 * look[6] + .25 * (more - 1), more - 1];
    }

    return {
      /* A blow or a hand on its soft parts (deform.js), at a place of its picture. */
      touch: (what, o) => (soft ? soft[what](o) : null),
      get speaks() { return speaks(); },
      /* Something is still on its way, whatever the head does: a drawn turn, a spring, a soft part, a mouth or a mood that changes. */
      get moves() { return !!around && !around.rests || !!soft && soft.ripples || stirs.on; }, reset() { stirs.reset(); stays = 0; mouth = leads = null; if (walker) walker.reset(); Object.values(moods).forEach((x) => x.reset()); if (around) around.reset(); if (soft) soft.reset(); bones.forEach((q) => { if (q.swing) q.swing.reset(); }); glad = null; set.mood = null; shots.forEach((s) => { s.on = 0; }); spoke = 0; face = null; near = on = 0; },
      /* dots: how many of the screen's to one of the picture's units. A mouth of a few dots opens more, or nobody would see it. */
      pose(moment, dt, dots = 9, placed = null) {
        more = m ? 1 + 1.3 * clamp((26 - long(m.from, m.to) * dots) / 20) : 1;
        const c = moment.ch, v = (k) => num(c[k]); words = clamp(dt > 0 ? words + clamp((moment.talks ? 1 : 0) - words, -dt / PACE.talk.out, dt / PACE.talk.in) : moment.talks ? 1 : 0); playMood(moment, dt); otherFace(moment, v, dt); set.strip = null; /* Before the picture of a laugh the lips part, and after it they close: so it is no change from shut to open. */ if (m && speaks() === 'strip') { set.strip = walker.step(max(0, num(dt)), set.turned >= 0 ? { sound: 'closed', size: 0 } : moment.say || (whole && face && !face.side && face.shows && face.own[5] + face.own[6] > .12 ? { sound: 'wide', size: 1.2 } : null) || { sound: (moment.talks || !moment.still) && !(set.mood && !moment.talks) ? moment.mouth : 'closed', size: 1.2 }); set.lips = rest; set.shots = []; set.drawn = 0; set.more = [1, 1, 0, edge]; set.tight = 1; set.paint = [0, 0, 0, 0]; } else if (m) lipsNow(moment, v, dt);
        set.turned = around && there('turn') ? around.step(max(0, num(dt)), v('head.around'), moment.talks ? moment.mouth !== 'closed' || (moment.say && moment.say.score) ? 'now' : 'back' : '') : -1; if (set.turned >= 0) set.turned = around.lidded(set.turned, v('lids'));
        fronts = set.turned >= 0 ? 0 : toward(fronts, 1, dt, .15); const turn = fronts * v('head.turn') * (face && face.side ? 1 - near : 1), brows = set.mood ? 1 - .6 * min(1, set.mood[7] / 4) : face && !face.side ? 1 - .8 * near : 1;
        set.pose = [turn * h.w * .085, v('head.nod') * h.h * .06, v('head.tilt') * .1, moment.laugh ? num(moment.laugh.shake) * h.h * PACE.laugh.body : 0]; set.body = [v('body.lean') * h.w * .05, v('body.rise') * h.h * .025, v('breath') * h.h * .013, num(moment.shoulders) * h.w * .085 * PACE.body.side]; set.push = moment.push && !moment.still ? moment.push.map((n) => num(n) * h.h) : [0, 0];
        set.lids = v('lids'); set.wink = max(set.lids, v('wink')); set.look = [v('eyes.x'), v('eyes.y')]; set.brow = [v('brows.lift') * brows, v('brows.tilt') * brows];
        time += max(0, dt); bones.forEach((b) => {
          if (moment.still) { if (b.swing) { b.swing.reset(); b.now = [0, 0]; } if (b.way === WAYS.feels) b.now = b.way(v, time, b.up, b.mind, clamp(dt, 0, .05), b); return; }
          /* With a spring, what only swings is left to it; an ear still perks up, and trembles after that. */
          const own1 = b.swing && (b.way === WAYS.sways || b.way === WAYS.hangs) ? [0, 0] : b.way(v, time, b.up, b.mind, clamp(dt, 0, .05), b); if (!b.swing) { b.now = own1; return; } const s = b.swing.step(max(0, num(dt)), set.pose, set.body, set.push); b.now = [0, 1, 2].map((i) => num(own1[i]) + s[i]);
        }); if (soft) soft.load(pictures || {}); set.soft = soft ? soft.step(max(0, num(dt)), set.pose, set.body, v('breath'), !!moment.still || set.turned >= 0, set.push, Object.assign({}, moment.world, { placed, offset: art.at })) : [];
        /* What sways without a spring does so for ever, and may be a little quicker. */
        stirs.step(num(dt), bones.flatMap((b) => [0, 1, 2].map((i) => num(b.now[i]) * (b.swing ? 1 : .5))).concat(set.soft.flatMap((o) => o.flat().slice(0, 3).map((n) => n / h.h)), near, on, veil, shots.map((s) => s.on), m && !set.strip ? set.lips : [], walker ? walker.open * .03 : 0, set.mood ? [set.mood[3] * .03, set.mood[7] * .03] : [0, 0]));
        return JSON.stringify([bones.map((b) => b.now), set.soft.map((o) => o.flat().map((n) => n * dots / 40)), m ? [set.lips, set.more, set.tight, set.paint, set.shots.map((l) => [shots.indexOf(l.shot), l.on])] : [], set.pose, set.body, set.push, set.lids, set.wink, set.look, set.brow, near, on, words, veil, set.turned, set.strip || 0, set.mood ? [set.mood.slice(0, 8), strips[set.mood[8]].count] : 0, lidWay && there('lids') ? 1 : 0].flat(4).map((n) => round(n * 400))) + (face ? face.take.image : '');
      },
      paint(ctx, pictures, W, base, alpha) {
        const b = bender(), image = pictures[art.image]; if (!b) return;
        const { gl, canvas, place } = b, det = base[0] * base[3] - base[1] * base[2], i = [base[3] / det, -base[1] / det, -base[2] / det, base[0] / det], back = (x, y) => [i[0] * (x - base[4]) + i[2] * (y - base[5]), i[1] * (x - base[4]) + i[3] * (y - base[5])];
        const o = back(0, 0), x = back(W, 0), y = back(0, W), dot = long(o, x) / W, put = (kind, name, ...value) => gl['uniform' + kind](place(name), ...value), all = (name, list, room) => gl.uniform4fv(place(name), new Float32Array(room * 4).map((_, k) => { const v = list[floor(k / 4)]; return v ? v[k % 4] || 0 : 0; }));
        if (canvas.width < W) canvas.width = canvas.height = W;
        gl.viewport(0, canvas.height - W, W, W); gl.disable(gl.BLEND); skinOf(b, 0, image);
        if (!known) { known = true; clear = isCutOut(image); figure = clear ? null : figureOf(image, size, h); if (m) [bright, hued] = lightOn(image, size, h); if (m) seam = seamOf(image, size, at, rest); }
        const lidded = !!lidWay && there('lids'); if (eyes.length && !lidded && (set.lids > .004 || set.wink > .004)) {
          if (!shut) { const t = T.eyes.shut; shut = shutEyes(eyes, image, size, t && { image: pictures[t.image], at: t.at, lines: eyes.map((e, n) => { const s = t.eyes[n]; if (!s) return null; const q = [s.from, s.to, s.up, s.down].map((p) => inFrame(p, e.at)[1]); return [(q[2] + q[3] - q[0] - q[1]) / 2, (q[0] + q[1]) / 2, (q[1] - q[0]) / 2]; }) }, m); }
          skinOf(b, 4, shut.sheet, image);
        }
        /* The layers, bottom first, in groups (see paint.js): the picture with what lies on it. Without a take there is one layer in one group. */
        /* A picture of the mouth gives the lips and what is between them, no more: the jaw always comes from the picture below, so there is one jaw. */
        /* Where a take has just the corners of the picture (they were tapped, not found), the picture's own ends of the line stay: two that lie
           a little apart would fade through skin. */
        const fine = (img, wide) => max(0, Math.log2(dot * img.naturalWidth / wide)), layers = [], shown = m ? set.shots : [], groups = [null], full = [0, 0, ...size];
        groups.forEach((_, g) => {
          const add = (role, unit, take, on, at1, own1, goes) => { if (take) skinOf(b, unit, pictures[take.image]); layers.push({ kind: [role, unit, g, goes], box: take ? take.at : full, how: [on, take ? fine(pictures[take.image], take.at[2]) : fine(image, size[0]), role > 1 ? .04 : .02, role === 1 && face.side && clear ? 1 : role > 1 && same(own1) ? 1 : 0], at: at1, own: own1 }); };
          const seen = face ? smooth(on) : 0, lent = face && !face.side ? smooth(words) : 0; if (seen < 1 || lent > 0) add(0, 0, null, 1, at, rest, 0);
          if (seen > 0) { add(0, 0, null, seen, face.at, face.own, 1); add(1, 1, face.take, seen, face.at, face.own, 1); }
          shown.forEach((s, i) => add(2, 2 + i, s.shot.take, s.on, at, s.shot.own, 0));
        });
        if (pieced) { const s = pictures[f.pieces], W1 = s.naturalWidth, H1 = s.naturalHeight; skinOf(b, 9, s); all('pieceAt', bones.map((b) => b.piece), BONES); all('pieceFrom', bones.map((b) => b.piece && [b.from[0] / W1, b.from[1] / H1, b.from[2] / W1, b.from[3] / H1]), BONES); layers.push({ kind: [6, 0, 0, 0], box: full, how: [1, max(0, Math.log2(dot * max(0, ...bones.map((b) => (b.piece ? b.from[2] / b.piece[2] : 0))))), 0, 0], at, own: rest }); }
        put('1f', 'drawn', m ? set.drawn : 0); /* What is played from sheets lies on top: the mouth, two neighbours mixed; the lids, one frame for each eye. The mouth of a mood or of a
           turned head goes before it, unless it speaks. Frame 0 is the picture itself, so nothing is laid there. */
        const cells = [[], [], [], [], [], []], mixes = [[], [], []], cell = (s, n) => { const i = pictures[s.sheet], row = floor(i.naturalWidth / s.cell[0]); return [n % row * s.cell[0] / i.naturalWidth, floor(n / row) * s.cell[1] / i.naturalHeight, s.cell[0] / i.naturalWidth, s.cell[1] / i.naturalHeight]; }, play = (role, s, one, two, a1, b1) => { skinOf(b, 3 + role, pictures[s.sheet]); cells[(role - 3) * 2] = cell(s, one); cells[(role - 3) * 2 + 1] = cell(s, two); mixes[role - 3] = [a1, b1]; layers.push({ kind: [role, 0, 0, 0], box: s.at, how: [1, max(0, Math.log2(dot * s.cell[0] / s.at[2])), 0, 0], at, own: rest }); };
        const cuts = (n) => (n ? set.mood && moods[set.mood[8]].cuts : graph && graph.pace > 2), firm = (u, n) => (cuts(n) ? (u < .5 ? 0 : 1) : smooth(clamp((u - PACE.strip.mix[n]) / (1 - 2 * PACE.strip.mix[n])))), gone = set.mood ? clamp(set.mood[3]) : 0, other1 = max(gone * (1 - smooth(veil)), face ? smooth(on) * (face.side ? 1 : 1 - smooth(words)) : 0);
        if (set.mood && set.mood[3] + set.mood[7] > .002) { const [one, two, u, , e1, e2, eu] = set.mood, s = strips[set.mood[8]], none = s.keys.rest, of = (f, much) => (f === none ? 0 : much); play(5, s, one, two, of(one, 1 - firm(u, 1)), of(two, firm(u, 1))); put('4f', 'eyes1', ...cell(s, e1)); put('4f', 'eyes2', ...cell(s, e2)); put('2f', 'border', high * .45, high * .7); put('2f', 'eyesMix', of(e1, 1 - firm(eu, 1)), of(e2, firm(eu, 1))); }
        if (set.strip) { const [one, two, u0] = set.strip, u = firm(u0, 0), shut1 = graph.key('shut'), a1 = one === shut1 ? 0 : (1 - u) * (1 - other1), b1 = two === shut1 ? 0 : u * (1 - other1); if (a1 + b1 > .002) play(3, strips.mouth, one, two, a1, b1); }
        if (lidded) { const n = lidWay.length - 1, [w0, w1] = PACE.looks.wake, awake = set.mood ? 1 - clamp((moods[set.mood[8]].narrow - w0) / (w1 - w0)) : 1, of = (v) => (face && on > .5 ? (v > .6 ? n : 0) : round(clamp(v) * awake * n)), l1 = of(set.lids), r1 = of(eyes.length > 1 ? set.wink : set.lids); if (l1 || r1) play(4, strips.lids, lidWay[l1], lidWay[r1], l1 ? 1 : 0, r1 ? 1 : 0); const [p0, p1] = [eyes[0], eyes[eyes.length - 1]].map((e) => e.at[0]); put('1f', 'between', p0 === p1 ? 1e9 : (p0 + p1) / 2); }
        if (set.turned >= 0) { const s = strips.turn; skinOf(b, 10, pictures[s.sheet]); put('4f', 'turnCell', ...cell(s, set.turned)); layers.length = 0; layers.push({ kind: [7, 0, 0, 0], box: s.at, how: [1, max(0, Math.log2(dot * s.cell[0] / s.at[2])), 0, 0], at, own: rest }); }
        all('cells', cells, 6); all('mixes', mixes, 3);
        put('1f', 'words', face && !face.side ? smooth(words) : gone > 0 ? smooth(veil) : 0); if (figure) skinOf(b, 5, figure, image); put('1f', 'still', figure ? 1 : 0);
        put('1i', 'layers', layers.length); gl.uniform4iv(place('kind'), new Int32Array(layers.flatMap((l) => l.kind))); put('4f', 'part', 1, 0, 0, 0);
        ['box', 'how'].forEach((name) => all(name, layers.map((l) => l[name]), LAYERS));
        if (face && face.side && !face.lined) { face.lined = true; face.marks = face.marks.concat(outlinesOf(h, size, image, pictures[face.take.image], face.take.at)); }
        const pull = face && near > .001 ? pulls(face.marks, near, h.w * .36, smooth(words)) : null; put('1i', 'marks', pull ? face.marks.length : 0); if (pull) { put('1f', 'reach', h.w * .36); all('mark', pull.at, MARKS); all('markGo', pull.go, MARKS); }
        gl.uniformMatrix3fv(place('view'), false, [x[0] - o[0], x[1] - o[1], 0, y[0] - o[0], y[1] - o[1], 0, o[0], o[1], 1]);
        put('2f', 'size', size[0], size[1]); put('1f', 'dot1', dot); put('1f', 'alpha', alpha);
        put('4f', 'head', h.x, h.y, h.w / 2, h.h / 2); put('2f', 'level', cos(headTurn), sin(headTurn)); put('2f', 'neck', f.neck[0], f.neck[1]); put('4f', 'pose', ...set.pose); put('4f', 'body', ...set.body); put('2f', 'push', ...set.push);
        put('1i', 'bones', bones.length); put('1i', 'cut', pieced ? bones.filter((b) => !b.piece).length : bones.length); all('bone', bones.map((b) => b.at), BONES); all('boneNow', bones.map((b) => [b.now[0], b.now[1], b.pin, b.wide]), BONES); all('boneMore', bones.map((b) => [b.now[2] || 0].concat(b.more)), BONES);
        const both = [0, 1, 2, 3].map((n) => eyes[n]).concat(face ? face.eyes : []); put('1i', 'eyes', eyes.length); all('eyeAt', both.map((e) => e && e.at), EYES * 2); all('eyeLid', both.map((e) => e && [e.up, e.down, e.reach, lidded ? 0 : e.side > 0 && eyes.length > 1 ? set.wink : set.lids]), EYES * 2);
        all('eyeLook', both.map((e) => e && [e.iris[0], e.iris[1], set.look[0] * .24, set.look[1] * min(.16, (e.up + e.down) * .2)]), EYES * 2); all('brow', both.map((e) => e && [e.brow[0], e.brow[1], set.brow[0] * .17, set.brow[1] * .13 * e.side]), EYES * 2); if (shut) { all('shutLine', shut.lines, EYES); all('shutSpan', shut.lines.map((l) => l.slice(4)), EYES); }
        put('1i', 'softs', soft && soft.load(pictures) ? 1 : 0); if (soft && soft.ready) { const map = soft.draw(); mapOf(b, 11, map, image); if (map.deep) mapOf(b, 12, map.deep, image, ['R16F', 'RED']); } put('1f', 'relief', soft && soft.map.deep ? RELIEF : 0);
        put('1i', 'lips', m && !set.strip ? 1 : 0);
        if (m) {
          const owns = layers.map((l) => l.own); all('mouthAt', layers.map((l) => l.at), LAYERS); all('ownPlace', owns.map((q) => q.slice(0, 4)), LAYERS); all('ownEdge', owns.map((q) => q.slice(4)), LAYERS);
          put('4f', 'toPlace', ...set.lips.slice(0, 4)); put('4f', 'toEdge', ...set.lips.slice(4)); put('4f', 'mouthMore', ...set.more); put('4f', 'paint', ...set.paint); gl.uniform1fv(place('seam'), seam.slice(0, SEAMS)); put('2f', 'ends', seam[SEAMS] * set.tight, seam[SEAMS + 1] * set.tight);
          const tint = (c) => { const v = shares(c), l = lightOf(v, 0); return v.map((x) => l + (x - l) * hued); }; put('3f', 'inside', ...tint(m.inside)); put('3f', 'tongue', ...tint(m.tongue)); put('4f', 'teeth', ...tint(m.teeth || m.inside).map((v) => v * bright), m.teeth ? 1 : 0);
        }
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.drawImage(canvas, 0, 0, W, W, 0, 0, W, W); ctx.restore();
      }
    };
  }
