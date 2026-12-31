  /* ---- The mind: what it does, as numbers. No page and no drawing in here, so tests run it alone. ---- */

  /* What is taken over, not jumped to. */
  const OVER = ['head.turn', 'head.tilt', 'head.nod', 'body.lean', 'body.rise', 'brows.lift', 'brows.tilt'];

  /* 0 to 1 with a small dip first, a small overshoot, and one settle. */
  function snap(k) {
    if (k <= 0) return 0; if (k >= 1) return 1;
    if (k < .18) return -FEEL.dip * sin((PI * k) / .18);
    const u = (k - .18) / .82 - 1, c = FEEL.over;
    return 1 + (c + 1) * u * u * u + c * u * u;
  }
  const smooth = (k) => k * k * (3 - 2 * k);
  /* From 0 to 1 the way a head turns: soon under way, slow to arrive. */
  const glide = (k) => { const v = clamp(k); return v * v * v * (v * (6 * v - 15) + 10) * .55 + (1 - (1 - v) ** 3) * .45; };
  function keyed(keys, ms) {
    if (ms <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++) if (ms < keys[i][0]) { const a = keys[i - 1], b = keys[i], k = (ms - a[0]) / (b[0] - a[0]); return b[2] === 'hold' ? a[1] : a[1] + (b[1] - a[1]) * (b[2] === 'linear' ? k : b[2] === 'snap' ? snap(k) : smooth(k)); }
    return keys[keys.length - 1][1];
  }
  const latest = (keys, ms) => { let v; for (const k of keys) { if (k[0] > ms) break; v = k[1]; } return v; };

  function mind(o = {}) {
    let r = (num(o.seed, 1) * 2654435761) >>> 0 || 1;
    const rnd = () => { r ^= r << 13; r >>>= 0; r ^= r >>> 17; r ^= r << 5; r >>>= 0; return r / 4294967296; };
    const between = (a) => a[0] + (a[1] - a[0]) * rnd();
    const pick = (list, not) => { const l = list.length > 1 ? list.filter((x) => x !== not) : list; return l[floor(rnd() * l.length)] || list[0]; };
    const has = o.has || (() => true), tell = o.tell || (() => {}), clips = Object.assign({}, CLIPS, o.clips), extras = o.extras || [];
    const who = Object.assign({ energy: .5, curiosity: .5, sleepiness: .5, sleep: true }, o.personality);
    const still = () => !!o.still, soft = !!o.soft;           // soft: a picture of someone moves like a person, not like a puppet
    const lips = () => (o.lips ? o.lips() : true);

    const ch = {}, art = {}, hide = {}, order = {}, mask = {};
    let now = 0, state = 'idle', idle = 'attentive', mood = 'neutral', much = 1, active = 0, idleAt = 0, idleNext = 14;
    let mouth = 'closed', mouthAt = -9;
    const lane = (every, table) => ({ every, table, name: '', from: {}, to: {}, val: {}, at: -9, dur: .25, due: 0, busy: false });
    const head = lane(FEEL.head, HEADS), body = lane(FEEL.body, BODIES);
    const eyes = { x: 0, y: 0, tx: 0, ty: 0, due: 0, off: 0 }; let look = null;
    let blinkAt = 1.4, blinkT = -1, again = false, breathT = 0, breathDur = 4;
    let lids = 0, lift = 0, tilt = 0, dip = 0, dipV = 0;
    let level = 0, levelAt = -9, peak = .2, env = 0, slow = 0, quiet = 9, open = false, vowel = 'open', beatAt = -9, voice = 0;
    let mic = 0, micSoft = 0, heard = 0, nodAt = -9;
    let live = null, liveAt = -9, sound = 'sil', mouthNow = null, script = null, scriptClock = null;
    /* A picture of someone (soft) keeps its own time: timing.js has the numbers, score.js reads a sentence. */
    const lipsOf = mouthOf(), aim = { sound: 'closed', size: 0, at: -9 }, late = { turn: 0, tilt: 0, nod: 0 }, went = {}, gaps = {}, speeds = {}, seed = num(o.seed, 1) % 997; let blinked = -9, shuts = [0, 0], under = [0, 0], over = false, overAt = 0, side = 0, sideAt = 0, sideDue = 3, sideEyes = 0, ahead = 1, calmer = 1, volume = 1, phraseAt = -1, dice = [];
    const scoreOf = () => { if (!script.score || script.count !== script.keys.length) { script.count = script.keys.length; script.score = score(script.keys, script.words); } return script.score; };
    const playing = new Map(); let sceneAt = between(FEEL.scene);
    const flicks = extras.map((x) => ({ x, due: between(Array.isArray(x.every) ? x.every.map((n) => num(n, 9)) : FEEL.extra), t: -1, way: 1 }));

    const act = () => ACTS[state === 'idle' ? idle : state];
    const feel = () => MOODS[mood] || MOODS.neutral;

    /* A lane holds a named pose, then snaps to the next one. */
    function send(l, name, wait = 0) {
      const a = act(), size = a.size * (feel().size || 1) * (still() ? 1 : .8 + rnd() * .4), to = l.table[name] || {};
      l.name = name; l.from = Object.assign({}, l.val); l.to = {};
      const talks = soft && l === head && state === 'talking'; Object.keys(to).forEach((k) => { l.to[k] = to[k] * size * (talks ? PACE.head.talk[k.slice(5)] : 1); });
      l.at = now + wait + (soft && l === head ? PACE.head.after : 0); l.dur = soft ? between(PACE.head.move) : between(FEEL.snap); l.busy = true;
      l.due = l.at + l.dur + clamp(between(l.every) * a.hold, FEEL.hold[0], FEEL.hold[1]);
      if (l === head) { const g = l.to['head.turn'] || 0; if ((a.gaze !== 'you' || (soft && abs(g - (l.from['head.turn'] || 0)) > .25)) && !look) { eyes.tx = clamp(g * (a.gaze === 'you' ? .8 : 1.3), -1, 1); eyes.due = now + (soft && a.gaze === 'you' ? PACE.head.after + l.dur * .6 : .5 + rnd()); } if (abs(g) > .4 && rnd() < .5) blinkAt = min(blinkAt, now + wait); }
    }
    function run(l) {
      const k = clamp((now - l.at) / l.dur);
      Object.keys(l.to).concat(Object.keys(l.from)).forEach((c) => { const a = l.from[c] || 0, b = l.to[c] || 0; l.val[c] = a + (b - a) * (soft ? eased(k) : snap(k)); });
      if (k >= 1) l.busy = false;
    }
    function repose(fast) { const a = act(); send(head, pick(a.heads, head.name), fast ? 0 : .07); send(body, pick(a.bodies, body.name), fast ? .05 : .18); eyes.due = 0; }

    function setIdle(next) {
      if (next === idle) return; idle = next; idleAt = now; idleNext = between([20, 45]);
      if (state !== 'idle') return;
      tell('state', { state, idle }); if (!still()) repose();
      if (next === 'waking') play('wakeUp');
    }
    function poke() { active = now; if (state === 'idle') { if (idle === 'asleep' || idle === 'drowsy') setIdle('waking'); else if (idle !== 'waking' && idle !== 'eager') setIdle('attentive'); } }
    function minded() {
      if (state !== 'idle' || still()) return;
      const gone = now - active, f = 1.6 - clamp(who.sleepiness), here = now - idleAt;
      if (idle === 'waking') { if (here > .9) { active = now; setIdle('attentive'); } return; }
      if (who.sleep !== false && gone > 300 * f) { setIdle('asleep'); return; }
      if (who.sleep !== false && gone > 190 * f) { setIdle('drowsy'); return; }
      if (here < idleNext || idle === 'asleep') return;
      if (gone > 80 * f) { setIdle(idle === 'bored' ? (rnd() < who.curiosity ? 'curious' : 'neutral') : 'bored'); idleAt = now; return; }
      setIdle(idle !== 'neutral' ? 'neutral' : rnd() < who.curiosity ? 'curious' : rnd() < who.energy ? 'eager' : 'attentive'); idleAt = now;
    }

    function setState(next) {
      const s = STATES.indexOf(next) >= 0 ? next : own(ALIAS, next) ? ALIAS[next] : 'idle';
      if (s === state) return s;
      over = true; const was = state, slept = was === 'idle' && (idle === 'asleep' || idle === 'drowsy'); state = s; active = now; idle = 'attentive'; idleAt = now;
      if (was === 'talking') hush();
      if (!(was === 'talking' && s === 'idle')) playing.forEach((p, k) => { if (p.clip.interrupt !== false) p.end = p.end || now; });
      quiet = 9; heard = 0;
      tell('state', { state, idle: s === 'idle' ? idle : null });
      if (still()) { rest(); return s; }
      repose(true); if (slept && s !== 'talking') play('wakeUp'); else if (s === 'listening') play('notice');
      sceneAt = now + between(FEEL.scene); if (s === 'thinking') sideDue = now + .35;
      return s;
    }
    /* The still picture of a state, for people who asked for less motion. */
    function rest() { const a = act(); [[head, a.heads[0]], [body, a.bodies[0]]].forEach(([l, n]) => { send(l, n); l.at = now - 1; run(l); }); }

    /* The word that is being said, told once: for captions, or to mark a text. */
    function tellWords(at) { const w = script.words; if (!w) return; while (script.word < w.length && num(w[script.word].start) <= at) { const x = w[script.word++]; if (at < num(x.end, x.start) + 400) tell('word', { text: String(x.text || ''), index: script.first + script.word - 1, start: num(x.start), end: num(x.end), cue: x.cue || '' }); } if (script.word > 60) { w.splice(0, script.word); script.first += script.word; script.word = 0; } }

    function hush() { over = true; level = 0; env = 0; live = null; script = null; open = false; }

    function play(what, more = {}) {
      const clip = typeof what === 'string' ? (own(clips, what) ? clips[what] : null) : cleanClip(what);
      if (!clip || still()) return false;
      const cur = playing.get(clip.layer);
      if (cur && !cur.end && cur.clip.priority > clip.priority) return false;
      over = true; playing.set(clip.layer, { name: typeof what === 'string' ? what : '', clip, t: 0, end: 0, w: 1, side: more.mirror ? -1 : 1, mark: 0 });
      return true;
    }

    /* Between two phrases: the head takes a new place just before the next one, the eyes first; at an end there is often a blink. */
    function phrased({ phrases }, at) {
      let n = -1; phrases.forEach((f, i) => { if (at >= f.from - PACE.phrase.before * 1000) n = i; }); if (n > phraseAt) { phraseAt = n; if (!still() && !head.busy && rnd() < (n ? PACE.phrase.turn : 1)) send(head, pick(act().heads, head.name)); if (!body.busy && rnd() < .5) send(body, pick(act().bodies, body.name), .3); }
      const f = phrases[n]; if (f && at > f.to && f.done !== true) { f.done = true; if (blinkT < 0 && now - blinked > PACE.blink.least && rnd() < PACE.phrase.blink) blinkAt = now + .04; }
    }

    /* A quick dip of the head on a stressed word. Without lips it is all there is, so it is larger. */
    function beat(size) { if (soft && script) return; if (soft && now - beatAt < PACE.accent.apart) return; if (still() || now - beatAt < .34) return; beatAt = now; dipV += size * (lips() ? 9 : 17); if (rnd() < .35) lift += .4; }

    function step(dt) { let left = clamp(num(dt), 0, .5); while (left > 1e-6) { const d = min(left, 1 / 60); left -= d; tick(d); } return out; }

    function tick(dt) {
      now += dt;
      const a = act(), m = feel(), w = still() ? 0 : 1;
      minded();

      // The voice: loudness against the loudest of late, so a quiet voice still moves the mouth.
      const said = state === 'talking', fresh = said && now - levelAt < FEEL.voiceLost ? level : 0;
      peak = max(.08, fresh, peak - peak * .1 * dt);
      const loud = clamp((fresh / peak - .12) / .75);
      env += (loud - env) * (1 - exp(-dt / (loud > env ? .02 : .05))); slow += (loud - slow) * (1 - exp(-dt / .3)); voice = env;
      let shape = null, saying = null, read1 = null; shuts = [0, 0]; under = [0, 0];
      if (script) {
        let at = (now - script.at) * 1000 + script.from; if (scriptClock) { try { at = num(scriptClock(), -1); } catch (e) { at = -1; } }
        if (at !== script.seen) { script.seen = at; script.stuck = 0; } else script.stuck += dt;                       // the player waits, so the mouth does
        if (at >= 0) tellWords(at);
        shape = at < 0 || script.stuck > .3 ? 'closed' : latest(script.keys, at + 15) || 'closed'; if (soft && at >= 0 && script.stuck <= .3) { const S = scoreOf(); read1 = { score: S, at }; saying = aimAt(S, at); shuts = shutAt(S, at); under = underline(S, at, (i) => { while (dice.length <= i) dice.push(rnd()); return dice[i]; }); phrased(S, at); }
        const end = script.keys[script.keys.length - 1][0]; if (at > end + 200) { script = null; over = true; }
        else if (script.read) { const k = script.keys; let n = 0; while (n + 1 < k.length && k[n + 1][0] <= at) n++; if (n > 16) k.splice(0, n); }      // a long reply keeps only what is to come
        if (shape !== 'closed') { if (quiet > .1 || (shape === 'open' && rnd() < .06)) beat(.35 + rnd() * .3); quiet = 0; voice = max(voice, .6); }
      } else if (live && now - liveAt < FEEL.voiceLost) { shape = live; if (soft) { if (sound === 'PP') shuts = [1, PACE.shut.press]; else { if (sound !== aim.sound && now - aim.at > PACE.speech.apart) { aim.sound = sound; aim.at = now; } saying = sound === 'sil' ? null : { sound: aim.sound === 'sil' ? sound : aim.sound, size: .85 }; } } if (loud - slow > .25) beat(.4 + rnd() * .3); }
      else if (loud > (open ? .1 : .18)) {
        if (!open || loud - slow > .22) { if (loud - slow > .22) beat(.3 + loud * .4); if (now - mouthAt > FEEL.mouthHold) vowel = pick(['open', 'open', 'wide', 'round', 'small'], vowel); }
        open = true; shape = loud < .4 ? 'small' : vowel; if (soft) { if (vowel !== aim.sound && now - aim.at > PACE.speech.apart * 1.3) { aim.sound = vowel; aim.at = now; } saying = { sound: aim.sound, size: clamp(.25 + env * .9) }; }
      } else open = false;
      if (soft) { volume += ((said && now - levelAt < FEEL.voiceLost ? clamp(slow * 1.5) : .8) - volume) * (1 - exp(-dt / .12)); const m = lipsOf.step(dt, saying, volume, saying ? 0 : PACE.speech.end); mouthNow = m.jaw > .004 || saying || shuts[0] || !m.lips.closed || m.lips.closed < .99 ? m : null; }
      const speaks = !!shape && shape !== 'closed';
      if (said) { if (speaks) { if (quiet > .3) quiet = 0; quiet = 0; } else { const q = quiet; quiet += dt; if (w && !(soft && script) && q <= .32 && quiet > .32 && !head.busy) send(head, pick(a.heads, head.name)); } }
      // Closed lips carry the mood. A mouth stays at least two drawings long, so it never flickers.
      const shut = m.mouth || a.mouth || 'closed', want = !w ? shut : speaks ? shape : said && quiet < .5 ? 'closed' : shut;
      if (want !== mouth && now - mouthAt >= FEEL.mouthHold) { mouth = want; mouthAt = now; }

      // Listening: it nods in the pauses, as people do.
      mic *= exp(-dt / .25); micSoft += (mic - micSoft) * (1 - exp(-dt / .1));
      if (state === 'listening' && w) { if (micSoft > .08) heard += dt; else if (heard > 1.1 && micSoft < .04) { heard = 0; if (now - nodAt > 2.5 && rnd() < .75) { nodAt = now; play('nod'); } } }

      if (w) {
        if (now >= head.due && !body.busy && !(soft && script && state === 'talking')) send(head, pick(a.heads, head.name), .09);
        else if (now >= body.due && !head.busy) send(body, pick(a.bodies, body.name));
        if (now >= sceneAt) { sceneAt = now + between(FEEL.scene); const mine = Object.keys(clips).filter((k) => { const g = clips[k].trigger; return g && [].concat(g.state || []).indexOf(state === 'idle' ? idle : state) >= 0; }); const l = (state === 'idle' ? SCENES[idle] || [] : []).concat(mine); if (l.length) play(pick(l), { mirror: rnd() < .5 }); }
      }
      run(head); run(body);

      // The eyes jump, and lead the head.
      if (look && soft && w) { if (now >= eyes.due) { eyes.due = now + between(PACE.eyes.every); const off = eyes.off ? 0 : (rnd() < .5 ? -1 : 1) * between(PACE.eyes.far); eyes.off = off; } eyes.tx = clamp(look[0] + eyes.off, -1, 1); eyes.ty = look[1]; }
      else if (look) { eyes.tx = look[0]; eyes.ty = look[1]; }
      else if (!w) [eyes.tx, eyes.ty] = a.gaze === 'up' ? [.5, -.6] : a.gaze === 'work' || a.gaze === 'down' ? [0, .5] : [0, 0];
      else if (now >= eyes.due) {
        eyes.due = now + between(soft ? PACE.eyes.every : [1.1, 4.2]); const g = a.gaze, j = (n) => (rnd() * 2 - 1) * n;
        [eyes.tx, eyes.ty] = g === 'you' && soft ? (rnd() < PACE.eyes.away && !(eyes.tx || eyes.ty) ? [(rnd() < .5 ? -1 : 1) * between(PACE.eyes.far), j(PACE.eyes.high)] : [0, 0]) : g === 'you' ? (rnd() < .8 ? [0, 0] : [j(.35), j(.2)]) : g === 'up' ? [(rnd() < .5 ? -1 : 1) * (.45 + rnd() * .4), -.6 - rnd() * .3] : g === 'down' ? [j(.2), .5] : g === 'work' ? [j(.6), .55] : g === 'away' ? [(rnd() < .5 ? -1 : 1) * (.5 + rnd() * .4), .15 + j(.2)] : rnd() < .45 ? [0, 0] : [j(.8), j(.35)];
      }
      /* A head that is drawn from several sides looks around while it does not speak: the eyes first, then the head. It speaks from the front. */
      if (soft && w && has('head.around')) {
        const A = PACE.around, partner = look && abs(look[0]) > .3 ? (look[0] < 0 ? -1 : 1) * .5 : 0;
        if (state === 'talking') { sideEyes = 0; sideDue = now + between(A.every); }
        else if (now >= sideDue) { sideEyes = sideEyes ? 0 : (rnd() < .5 ? -1 : 1) * (state === 'thinking' ? A.think : between(A.far)); sideAt = now; sideDue = now + between(sideEyes ? A.hold : A.every); }
        if (state === 'talking' || now - sideAt >= A.lead) side = sideEyes || (state === 'talking' ? 0 : partner);
        if (sideEyes) { eyes.tx = clamp(sideEyes * 1.4, -1, 1); eyes.ty = 0; } if ((side || now - sideAt < A.go) && (!has('lids.around') || now - sideAt < A.lead + A.go)) { blinkT = -1; blinkAt = max(blinkAt, now + .3); }                 // the lids are those of the front, or of a side it stands at
      }
      const jump = w ? 1 - exp(-dt / .022) : 1; eyes.x += (eyes.tx - eyes.x) * jump; eyes.y += (eyes.ty - eyes.y) * jump;

      // Blinks.
      let blink = 0; const bl = soft ? PACE.blink : FEEL.blink;
      if (w && a.lids < .9) {
        if (soft && blinkT < 0 && !again && now >= blinkAt && now - blinked < PACE.blink.least) blinkAt = blinked + PACE.blink.least; if (blinkT < 0 && now >= blinkAt) blinkT = 0;
        if (blinkT >= 0) {
          blinkT += dt; const b = blinkT;
          blink = b < bl.shut ? b / bl.shut : b < bl.shut + bl.stay ? 1 : 1 - (b - bl.shut - bl.stay) / bl.open; if (soft) blink = b < bl.shut ? 1 - (1 - blink) ** 2 : smooth(clamp(blink));
          if (b >= bl.shut + bl.stay + bl.open) { blink = 0; blinkT = -1; blinked = now; again = !soft && !again && rnd() < FEEL.blink.twice; blinkAt = now + (again ? .09 : between(soft ? bl.every[state === 'talking' ? 'talking' : 'other'] : bl.every)); }
        }
      }
      const ease = w ? 1 - exp(-dt / (state === 'idle' ? .12 : .05)) : 1;
      lids += (clamp(a.lids + num(m.lids) * much) - lids) * ease; lift += (clamp(a.lift + num(m.lift) * much, -1, 1) - lift) * ease; tilt += (clamp(a.tilt + num(m.tilt) * much, -1, 1) - tilt) * ease;
      dipV += (-dip * 190 - dipV * 17) * dt; dip += dipV * dt;

      if (w) { breathT += dt / breathDur; if (breathT >= 1) { breathT -= 1; breathDur = between(FEEL.breath) * (a.breath || 1); } }

      Object.keys(ch).forEach((k) => { ch[k] = 0; }); [art, hide, order, mask].forEach((x) => Object.keys(x).forEach((k) => delete x[k]));
      [head, body].forEach((l) => Object.keys(l.val).forEach((k) => { ch[k] = (ch[k] || 0) + l.val[k]; }));
      ch['head.nod'] = (ch['head.nod'] || 0) + (dip + num(m.nod) * much) * (w || .5);
      /* Nobody holds still like a photograph: the smallest sway, never the same twice. */
      if (soft && w) {
        const mute = lips() ? 1 : PACE.still.more, L = PACE.life, calm = L.size * (L.least + (1 - L.least) * (.5 + .5 * wander(now, L.lull, seed + 9))) * (calmer += ((speaks ? .6 : 1) - calmer) * (1 - exp(-dt / .3))), life = (n) => (wander(now, L.slow, seed + n) * .75 + wander(now, L.quick, seed + n + 40) * .25) * calm, add = (k, v) => { ch[k] = (ch[k] || 0) + v; };
        add('head.turn', life(1)); add('head.tilt', life(2)); add('head.nod', life(3) * .8 + under[0] * mute); add('head.tilt', under[0] * .12);
        /* The shoulders come after the head, and a little. */
        const go = 1 - exp(-dt / PACE.body.late); late.turn += ((ch['head.turn'] || 0) - late.turn) * go; late.nod += ((ch['head.nod'] || 0) - late.nod) * go; add('body.lean', late.turn * PACE.body.share); add('body.rise', -late.nod * PACE.body.rise); out.shoulders = late.turn;
      }
      const you = soft && w && a.gaze === 'you' ? PACE.head.back : 0; ch['eyes.x'] = eyes.x - (head.val['head.turn'] || 0) * you; ch['eyes.y'] = eyes.y - (ch['head.nod'] || 0) * you * .6; ch.lids = max(lids, blink); if (has('head.around')) { /* The small turn of the front picture goes before the drawn ones come. */ ahead += ((sideEyes || side ? 0 : 1) - ahead) * (1 - exp(-dt / .045)); ch['head.turn'] = (ch['head.turn'] || 0) * ahead; ch['head.around'] = w ? side : 0; if (side) ch['body.lean'] = (ch['body.lean'] || 0) + side * .12; } ch['brows.lift'] = lift + (soft ? under[1] * (lips() ? 1 : PACE.still.more) : 0); ch['brows.tilt'] = tilt; ch.voice = voice * w; ch.breath = w ? .5 - .5 * cos(2 * PI * breathT) : 0;
      // Eyes nobody can see, behind dark glasses: the head shows where it looks.
      if (!has('eyes.x')) { ch['head.turn'] = (ch['head.turn'] || 0) + eyes.x * .3; ch['head.nod'] += eyes.y * .25; }

      flicks.forEach((f) => {
        if (!w) return; const kind = f.x.kind || 'flick', long = kind === 'sway' ? 2.6 : kind === 'puff' ? 1 : .34;
        if (kind !== 'flick' && kind !== 'sway' && kind !== 'puff') return;                    // a kind from a newer kit or an add-on
        if (f.t < 0) { if (now < f.due || (state === 'idle' && idle === 'asleep' && rnd() < .7)) return; f.t = 0; f.way = rnd() < .5 ? -1 : 1; }
        f.t += dt; const k = f.t / long;
        if (k >= 1) { f.t = -1; f.due = now + between(Array.isArray(f.x.every) ? f.x.every.map((n) => num(n, 9)) : FEEL.extra); return; }
        const v = kind === 'puff' ? sin(PI * k) : kind === 'flick' ? sin(PI * 2 * k) * (1 - k * .4) : sin(PI * 3 * k) * (1 - k);
        ch[f.x.channel] = (ch[f.x.channel] || 0) + v * num(f.x.size, 1) * (kind === 'puff' ? 1 : f.way);
      });

      let laugh = null; playing.forEach((p, k) => {
        p.t += dt * 1000; const c = p.clip;
        if (p.end) { p.w = 1 - (now - p.end) / .12; if (p.w <= 0) { playing.delete(k); over = true; return; } }
        if (p.t >= c.length) { playing.delete(k); over = true; tell('clip', { name: p.name, on: false }); }
        while (p.mark < c.marks.length && c.marks[p.mark][0] <= p.t) tell('mark', { clip: p.name, name: c.marks[p.mark++][1] });
        if (p.t >= c.length) return;
        const ha = soft && p.name === 'laugh' ? laughAt(p.t / 1000) : null; if (ha) laugh = ha; if (soft && p.name === 'laugh') { if (ha) { const n = PACE.laugh; ch['head.nod'] = (ch['head.nod'] || 0) - n.nod * ha.size + n.nod * .5 * ha.shake; ch['body.rise'] = (ch['body.rise'] || 0) + n.shake * .5 * ha.shake; if (!speaks && !p.end) art.mouth = ha.open > .3 ? 'wide' : 'smile'; } return; }
        at(c, p.t, out, p.w * (soft && own(PACE.clips, p.name) ? PACE.clips[p.name] : 1), p.side, !p.end); if (soft && ch.lids > 1) ch.lids = 1;
      });
      if (soft && read1) delete art.mouth;                                                       // a sentence keeps the mouth to its end, also where the lips close
      /* For a picture that is bent: how much of each sound is in the mouth, and the mood that stays in its corners while it talks. */
      const said1 = w && mouthNow && !(art.mouth && !speaks) ? mouthNow : null; out.lips = said1 && said1.lips; out.jaw = said1 ? said1.jaw : null; out.shut = shuts[0]; out.press = shuts[1];
      /* The same for a mouth that plays pictures (strip.js): the sentence and the moment in it, or the one sound that is heard now. */
      out.say = !w || (art.mouth && !speaks) ? null : read1 ? Object.assign(read1, { volume }) : shuts[0] ? { sound: 'PP', size: 0 } : saying; out.mien = shut; out.look = { name: mood, much }; out.laugh = laugh; out.talks = w && state === 'talking';
      if (speaks) delete art.mouth;                                                             // a yawn never hides a word
      /* Whoever begins to move the head takes it over from where it is, and with the speed it has. */
      if (soft && w) {
        OVER.forEach((k) => { const [g, v] = gaps[k] || [0, 0], t = now - overAt, to = num(ch[k]); if (over) gaps[k] = k in went ? [went[k] - to, speeds[k] || 0] : [0, 0]; ch[k] = to + (over ? gaps[k][0] : (g + v * t) * (1 - eased(t / PACE.over))); speeds[k] = k in went && dt > 0 ? (ch[k] - went[k]) / dt : 0; went[k] = ch[k]; }); if (over) overAt = now; over = false;
      }
      Object.keys(ch).forEach((k) => { ch[k] = clamp(num(ch[k]), k === 'lids' || k === 'breath' || k === 'voice' ? 0 : -1.25, k === 'lids' || k === 'breath' || k === 'voice' ? 1 : 1.25); });
      out.mouth = art.mouth || mouth; out.still = !w;
      rests = !head.busy && !body.busy && blinkT < 0 && !speaks && !playing.size && abs(dip) < .01 && abs(eyes.tx - eyes.x) < .02 && !flicks.some((f) => f.t >= 0);
    }
    /* Whether nothing moves that is seen: what the mind does, and what the drawing still has on its way (a drawn turn, a swing). The stage and an app
       both read it here, at the moment they ask, so they cannot differ. */
    let rests = false; const out = { ch, art, hide, order, mask, mouth, get calm() { return rests && !(o.moves && o.moves()); } };
    if (still()) rest(); else { repose(true); [head, body].forEach((l) => { l.at = -1; run(l); l.busy = false; }); }

    return {
      out, step, play, poke, state: setState, stop: hush,
      mood(name, amount = 1) { let k = own(MOOD_ALIAS, name) ? MOOD_ALIAS[name] : name; if (!own(MOODS, k) || (o.moods && k !== 'neutral' && o.moods.indexOf(k) < 0)) k = 'neutral'; const turn = k !== mood; mood = k; if (turn) over = true; much = clamp(num(amount, 1)); if (turn && still()) rest(); else if (turn && state !== 'talking' && !head.busy) send(head, pick(act().heads, head.name)); return k; },
      level(v) { level = clamp(num(+v)); levelAt = now; if (level > .02) active = now; }, hear(v) { mic = max(mic, clamp(num(+v))); active = now; },
      viseme(v) { if (plain(v)) { let best = 'sil', most = .1; Object.keys(v).forEach((k) => { if (num(v[k]) > most) { most = v[k]; best = k; } }); v = best; } live = shapeOf(v); sound = soundOf(v); liveAt = now; if (live !== 'closed') active = now; },
      say(given, clock) { const keys = plan(given || {}); if (!keys.length) return false; phraseAt = -1; dice = []; script = { keys, at: now, from: num(given.from), seen: -1, stuck: 0, words: Array.isArray(given.words) ? given.words.filter(plain).slice() : null, word: 0, first: 0 }; scriptClock = typeof clock === 'function' ? clock : null; return true; },
      /* More words of a text that is still coming in, their times counted from now: the plan goes on, the word being spoken too. */
      feed(words) {
        const keys = plan({ words }); if (!keys.length) return;
        if (!script || !script.read) { script = { keys: [], at: now, from: 0, seen: -1, stuck: 0, read: true, words: [], word: 0, first: 0 }; scriptClock = null; }
        const from = (now - script.at) * 1000 + script.from; keys.forEach((k) => script.keys.push([k[0] + from, k[1], k[2]])); words.forEach((x) => script.words.push({ text: x.text, start: x.start + from, end: x.end + from, cue: x.cue }));
      },
      /* Something to do at the last word that was given; false when it is over already. */
      cue(name) { const w = script && script.words; if (!w || script.word >= w.length) return false; w[w.length - 1].cue = name; return true; },
      get reading() { return !!script && !!script.read; }, get saying() { return !!script; },
      look(x, y) { look = x === null || x === undefined ? null : [clamp(num(x), -1, 1), clamp(num(y), -1, 1)]; if (look) active = now; },
      idle(name) { if (IDLE.indexOf(name) >= 0) { active = now - (name === 'asleep' ? 1e6 : name === 'drowsy' ? 220 * (1.6 - clamp(who.sleepiness)) : name === 'bored' ? 90 * (1.6 - clamp(who.sleepiness)) : 0); setIdle(name); } },
      /* There is more to say: also in a pause, and while a player is still loading. */
      get speaks() { return !!script && state === 'talking' && script.stuck < 30; },
      /* What was going on, for the mind of the next character. */
      get talk() { return { much, live: live && now - liveAt < FEEL.voiceLost ? live : null, script: script && { keys: script.keys, from: (now - script.at) * 1000 + script.from, clock: scriptClock, read: script.read, words: script.words, word: script.word, first: script.first } }; },
      take(t) { much = t.much; if (t.live) { live = t.live; liveAt = now; } if (t.script) { script = { keys: t.script.keys, at: now, from: t.script.from, seen: -1, stuck: 0, read: t.script.read, words: t.script.words, word: t.script.word, first: t.script.first }; scriptClock = t.script.clock; } },
      get now() { return { state, idle: state === 'idle' ? idle : null, mood, mouth: out.mouth, time: now, calm: out.calm }; }
    };
  }
