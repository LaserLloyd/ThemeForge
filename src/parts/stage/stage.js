  /* ---- The stage ---- */

  async function getRig(avatar, signal) {
    if (plain(avatar)) return check(avatar);
    const url = new URL(String(avatar), doc.baseURI), res = await global.fetch(url.href, { signal });
    if (!res.ok) throw flaw('load', 'the package could not be loaded (' + res.status + ')');
    const text = await res.text(); if (text.length > MAX.text) throw flaw('large', 'the package is too large');
    return check(JSON.parse(text), url.href);
  }
  const loadPicture = (src) => new Promise((ok, no) => { const i = new global.Image(); i.decoding = 'async'; i.onload = () => ok(i); i.onerror = () => no(flaw('load', 'a picture could not be loaded')); i.src = src; });
  /* had: the pictures of the character before. One that is the same is used again, so changing a face on it costs nothing. */
  async function loadPictures(images, had = {}, late = new Set(), tell = () => {}) {
    const names = Object.keys(images).filter((k) => !late.has(k)), old = Object.values(had), of = (k) => old.find((i) => i.src === images[k]), got = await Promise.all(names.map((k) => of(k) || loadPicture(images[k]))), dots = (i) => num(i.naturalWidth) * num(i.naturalHeight); let all = got.reduce((n, i) => n + dots(i), 0); if (all > MAX.dots) throw flaw('large', 'the pictures of the package are too large');
    const out = names.reduce((o, k, i) => Object.assign(o, { [k]: got[i] }), {}), take = (k, i) => { all += dots(i); if (all > MAX.dots) throw flaw('large', 'too large'); out[k] = i; tell(k); };
    /* The sheets of frames come when they come. One that does not is no fault: the mouth speaks with the takes, or stays shut. */
    const waits = [...late].filter((k) => own(images, k)).map((k) => (of(k) ? Promise.resolve(take(k, of(k))) : loadPicture(images[k]).then((i) => i.decode().catch(() => {}).then(() => take(k, i)))).then(() => true, (e) => { global.console.warn('stage: ' + k + ': ' + e.message); return false; }));
    Object.defineProperty(out, 'whole', { value: Promise.all(waits).then((l) => l.every(Boolean)) }); return out;
  }

  /* A scene is drawn by the same code as a character: parts that move with channels, and a loop for each channel. */
  const LOOPS = { drift: (v) => v, sway: (v) => sin(PI * 2 * v), pulse: (v) => .5 - cos(PI * 2 * v) / 2 };
  function checkScene(raw, base = '') {
    if (!plain(raw) || raw.format !== 'forge-scene') throw new Error('not a scene package');
    const scene = check(Object.assign({}, raw, { format: FORMAT }), base).rig, loops = {};
    if (plain(raw.loops)) Object.keys(raw.loops).slice(0, 40).forEach((k) => { const l = raw.loops[k]; if (plain(l) && own(LOOPS, l.kind || 'drift')) loops[k] = { wave: LOOPS[l.kind || 'drift'], seconds: clamp(num(l.seconds, 10), .2, 3600), from: num(l.from) }; });
    return Object.assign(scene, { loops, states: Array.isArray(raw.states) ? raw.states.map(String) : null });
  }

  /* A flat picture is a rig of one part that moves very little, because there is nothing behind it. */
  const flat = (w, h) => ({ format: FORMAT, version: 1, name: '', size: [w, h], focus: { x: w / 2, y: h / 2, w: min(w, h) }, images: {}, parts: [{ id: 'picture', tags: ['head', 'body'], pivot: [w / 2, h * .9], z: 0, moves: {
    'head.turn': { x: w * .012 }, 'head.tilt': { rotate: 1.6 }, 'head.nod': { y: h * .014 }, 'body.lean': { x: w * .006 }, 'body.rise': { scaleY: .006 }, breath: { scaleY: .006 } }, arts: { rest: { draw: [] } } }] });

  /* Without options it gives back the character that is there already, like the other parts. */
  const homes = new WeakMap();
  function stage(host, options) {
    if (!options && homes.has(host)) return homes.get(host);
    const o = Object.assign({ avatar: null, audio: null, name: '', ring: true, seed: floor(Math.random() * 1e9) + 1, clock: 'page', shape: 'circle' }, options); o.name = o.name === null || o.name === undefined ? '' : String(o.name);
    const listeners = new Map(), emit = (type, detail = {}) => (listeners.get(type) || []).slice().forEach((fn) => { try { fn(detail); } catch (e) { global.console.error(e); } });
    const canvas = node('canvas', { class: 'ui-stage__canvas', 'aria-hidden': 'true' }), pic = node('img', { class: 'ui-stage__still', alt: '', decoding: 'async' }), letter = node('span', { class: 'ui-stage__letter', 'aria-hidden': 'true' });
    const seat = (k) => ({ el: node('span', { class: 'ui-stage__scene', hidden: true, 'aria-hidden': 'true', 'data-ui-layer': k }), scene: null, load: null, due: 0 }), seats = { back: seat('back'), front: seat('front') };
    const el = node('div', { class: 'ui-stage', role: 'img', 'data-ui-state': 'idle' }, node('span', { class: 'ui-stage__ring', 'aria-hidden': 'true' }), node('span', { class: 'ui-stage__disc' }, seats.back.el, letter, pic, canvas, seats.front.el));
    const whole = o.shape === 'full'; if (whole) el.dataset.uiShape = 'full';          // the whole picture in a frame, not a face in a circle
    if (!o.ring) el.dataset.uiRing = 'off';
    host.append(el);

    let doll = null, art = null, brain = null, rig = null, over = false, failed = false, faults = 0, led = false, lastSound = -9, clock = 0, seen = true, W = 0, due = 0, load = null, ear = null, micEar = null, talk = false, quiet = 9, cut = false, shownLevel = -1, name = o.name, keep = {}, mouths = null, tapped = null, told = -9, reading = null;
    let problem = null;                  // why there is no character: { where, word, error }
    let owed = 0, turnAt = 0, lookAt = 0, covered = false, lived = global.performance.now();       // for the page's clock: time not yet given, when to draw next, when to look for a cover, when it last ran
    const join = o.clock && clocks.get(o.clock);
    let following = null, held = false, soft = false, flash = 0;                 // a wait followed: it set the state; words may override it; when an error pose ends
    let prompt = null, onTap = null, asked = false, turn = 0, heldFor = 0, sounding = false;     // sound held back: the button; what a tap runs; whether the app said so; the app expects to be heard
    let tier = 0, gap = 0, spent = 0, late = 0, frames = 0, tierAt = 0, risen = false, still = lessMotion();
    let ctx = null; try { ctx = canvas.getContext('2d'); } catch (e) { ctx = null; }

    const label = () => { const s = el.dataset.uiState, w = WORDS[s]; el.setAttribute('aria-label', (name || '') + (w ? (name ? ', ' : '') + t(w, el) : '') || t('viewerPicture', el)); };
    const unmuteWords = () => (typeof o.unmute === 'string' && o.unmute) || t('stageUnmute', el);
    const make = (r, d, more) => mind(Object.assign({ seed: o.seed, has: d ? d.has : () => false, soft: !!d && !!d.soft, moves: () => !!d && d.moves, lips: () => !!d && d.lips && el.dataset.uiFar === undefined, clips: r && r.clips, extras: r ? r.extras : [], moods: r && r.moods, still, personality: Object.assign({}, r && r.personality, o.personality), tell }, more));
    function tell(type, detail) { if (type === 'state') { if (turnAt === Infinity) lived = global.performance.now(); turnAt = 0; wake(); el.dataset.uiState = detail.state; el.dataset.uiIdle = detail.idle || ''; label(); showScenes(); if (detail.state !== 'talking') uncaption(); } if (type === 'word') { caption(detail); if (detail.cue) act(detail.cue); } emit(type, detail); }
    function rebuild() { const now = brain ? brain.now : null, was = brain ? brain.talk : null; brain = make(rig, doll); if (now) { brain.state(now.state); brain.mood(keep.mood || now.mood, keep.much); brain.take(was); } if (keep.look) brain.look(...keep.look); if (doll) doll.reset(); }

    /* Every failure ends here: the still picture with the ring, and one word to the app. */
    function fail(error, where) {
      if (over) return; doll = null; art = null; rig = null; el.dataset.uiStill = ''; delete el.dataset.uiLive; rebuild();
      if (!failed) { failed = true; const word = wordOf(error, where); problem = { where, word, error }; emit('error', { error, where, word }); global.console.warn('stage: ' + where + ': ' + ((error && error.message) || error)); }
    }

    async function avatar(what) {
      if (load) load.abort(); const mine = load = new AbortController(); failed = false; problem = null; faults = 0;
      const isRig = plain(what) || (typeof what === 'string' && /\.json([?#]|$)/i.test(what));
      const showStill = (src) => { const url = src && UI.safeUrl(src) ? src : ''; pic.hidden = !url; if (url && pic.getAttribute('src') !== url) pic.src = url; };
      name = o.name || (plain(what) && typeof what.name === 'string' && what.name.slice(0, 80)) || ''; letter.textContent = [...name][0] || '';
      if (o.still || !isRig) showStill(o.still || what); else { pic.hidden = true; pic.removeAttribute('src'); }
      if (!what) { doll = null; art = null; rig = null; el.dataset.uiStill = ''; delete el.dataset.uiLive; rebuild(); label(); return false; }
      try {
        let got, pictures;
        if (isRig) { got = (await getRig(what, mine.signal)).rig; pictures = await loadPictures(got.images, art ? art[1] : {}, sheetsOf(got), () => { if (!over && art && art[1] === pictures) again(); }); }
        else {
          if (!UI.safeUrl(what)) throw flaw('address', 'not a picture address'); const i = await loadPicture(what), r = flat(i.naturalWidth || 256, i.naturalHeight || 256);
          got = check(r).rig; got.parts[0].arts.rest = { image: 'picture', at: [-r.size[0] * .03, -r.size[1] * .03, r.size[0] * 1.06, r.size[1] * 1.06] }; pictures = { picture: i };
        }
        if (mine.signal.aborted || over) return false;
        if (!ctx) throw flaw('canvas', 'nothing to draw on');
        const next = puppet(got, pictures, whole); if (whole) { const side = max(...got.size); el.style.aspectRatio = got.size.join(' / '); el.style.setProperty('--ui-stage-across', side / got.size[0] * 100 + '%'); el.style.setProperty('--ui-stage-down', side / got.size[1] * 100 + '%'); } size();
        next.draw(ctx, W, make(got, next).out, 0, true);                                       // it has to draw once before it takes the old one's place
        if (art) Object.values(art[1]).forEach((i) => { if (!Object.values(pictures).includes(i)) forget(i); }); doll = next; art = [got, pictures]; rig = got; name = o.name || got.name; if (!o.still && typeof got.still === 'string') { try { showStill(pictureUrl(got.still, '')); } catch (e) { /* it has a letter */ } }
        rebuild(); delete el.dataset.uiStill; el.dataset.uiLive = ''; el.dataset.uiPixel = got.pixel ? 'on' : ''; far(); label(); paint(0, true); emit('ready', { name: got.name });
        return true;
      } catch (e) { if (mine.signal.aborted) return false; fail(e, 'avatar'); label(); return false; }
    }

    function size() {
      const w = max(el.clientWidth, whole ? el.clientHeight : 0) || num(o.size, 160), n = clamp(round(w * min(global.devicePixelRatio || 1, tier > 1 ? 1 : 2)), 16, 1024);
      el.toggleAttribute('data-ui-small', w < 140);
      if (n !== W || canvas.width !== n) { W = n; canvas.width = canvas.height = n; if (doll) { doll.reset(); far(); } }
    }
    /* A mouth of a few dots flickers more than it talks: then the head and the ring do it. */
    function far() { const px = doll && rig ? (doll.mouthWidth / rig.focus.w) * (el.clientWidth || num(o.size, 160)) : 0; if (doll && doll.lips && doll.mouthWidth && px < FEEL.minMouth) el.dataset.uiFar = ''; else delete el.dataset.uiFar; }

    /* Behind the character and in front of it: a scene, a picture, or an element of the app such as a video. A scene that will not
       load or draw is left out; the character does not notice. */
    const showScenes = () => Object.keys(seats).forEach((k) => { const s = seats[k].scene, n = brain && brain.now; if (s && s.states) seats[k].el.toggleAttribute('data-ui-off', !n || !(s.states.includes(n.state) || s.states.includes(n.idle))); });
    async function scene(where, what) {
      if (!own(seats, where)) throw new Error('a scene goes to back or front');
      const s = seats[where]; if (s.load) s.load.abort(); const mine = s.load = new AbortController();
      const put = (child, got) => { s.scene = got || null; s.due = 0; s.el.removeAttribute('data-ui-off'); s.el.replaceChildren(...(child ? [child] : [])); s.el.hidden = !child; showScenes(); if (doll) doll.reset(); paint(0, true); return true; };
      if (!what) { put(null); return false; }
      try {
        if (what.nodeType === 1) return put(what);
        if (typeof what === 'string' && own(UI.stage.scenes, what)) what = UI.stage.scenes[what];
        let raw = what, base = '';
        if (typeof what === 'string') {
          if (!/\.json([?#]|$)/i.test(what)) { if (!UI.safeUrl(what)) throw flaw('address', 'not a picture address'); const i = await loadPicture(what); if (mine.signal.aborted || over) return false; i.alt = ''; return put(i); }
          base = new URL(what, doc.baseURI).href; const res = await global.fetch(base, { signal: mine.signal }); if (!res.ok) throw flaw('load', 'the scene could not be loaded (' + res.status + ')'); const text = await res.text(); if (text.length > MAX.text) throw flaw('large', 'the package is too large'); raw = JSON.parse(text);
        }
        const got = checkScene(raw, base), pictures = await loadPictures(got.images), drawn = puppet(got, pictures); if (mine.signal.aborted || over) return false;
        const c = node('canvas', { class: 'ui-stage__layer' }), g = c.getContext('2d'); if (!g) throw flaw('canvas', 'nothing to draw on');
        return put(c, { art: [got, pictures], puppet: drawn, canvas: c, ctx: g, loops: got.loops, states: got.states, time: 0, moment: { ch: {}, art: {}, hide: {}, order: {}, mask: {}, mouth: 'closed' } });
      } catch (e) { if (mine.signal.aborted || over) return false; put(null); emit('error', { error: e, where: 'scene', word: wordOf(e, 'scene') }); global.console.warn('stage: scene: ' + ((e && e.message) || e)); return false; }
    }
    /* Thirty times a second is plenty for a cloud. With less motion it stands still. */
    function paintScenes(dt, force) {
      Object.keys(seats).forEach((k) => {
        const seat = seats[k], s = seat.scene; if (!s) return; if (!still) s.time += dt; seat.due -= dt;
        if (!force && (seat.due > 0 || seat.el.hasAttribute('data-ui-off'))) return; seat.due = .03;
        try {
          const fresh = s.canvas.width !== W; if (fresh) { s.canvas.width = s.canvas.height = W; s.puppet.reset(); }
          Object.keys(s.loops).forEach((c) => { const l = s.loops[c], v = s.time / l.seconds + l.from; s.moment.ch[c] = l.wave(v - floor(v)); }); s.moment.ch.voice = brain.out.ch.voice || 0;
          s.puppet.draw(s.ctx, W, s.moment, dt, force || fresh);
        } catch (e) { scene(k, null); emit('error', { error: e, where: 'scene', word: wordOf(e, 'scene') }); global.console.warn('stage: scene: ' + e.message); }
      });
    }

    /* A scene is behind the character and to be seen: then its own backdrop stays out of the picture. */
    const bare = () => !!seats.back.el.firstChild && !seats.back.el.hasAttribute('data-ui-off');
    let posed = null;
    function again() { if (!posed) { paint(0, true); return; } if (W) paintScenes(0, true); me.pose(posed[0], posed[1]); }
    function paint(dt, force) {
      if (W) paintScenes(dt, force);
      if (!doll || !ctx) return;
      try { const m = brain.out; m.bare = bare(); if (el.dataset.uiFar === '') m.mouth = 'closed'; doll.draw(ctx, W, m, dt, force); faults = 0; }
      catch (e) { if (++faults >= 3) fail(e, 'drawing'); }
    }

    /* With less motion a state is one picture: everything that would still swing has arrived. */
    function settle() { for (let i = 0; i < 8; i++) brain.step(.05); if (doll) doll.reset(); paint(0, true); }

    let hold = 0;
    function step(dt) {
      if (over) return; dt = clamp(num(dt), 0, .5); clock += dt;
      let v = null;
      try { if (ear) v = ear.read(); } catch (e) { ear = null; global.console.warn('stage: the sound cannot be heard: ' + e.message); }
      try { if (micEar) brain.hear(micEar.read()); } catch (e) { micEar = null; global.console.warn('stage: the microphone cannot be heard: ' + e.message); }
      // Cut off while it sounded: what the player still lets out is not a new reply, until it has been quiet for a moment.
      if (v !== null) { quiet = v > .03 ? 0 : quiet + dt; if (quiet >= FEEL.afterStop) cut = false; if (cut) v = 0; heard(v); }
      if (mouths) readLips(dt, v);
      listenFor(dt, v);
      if (flash && clock >= flash) handBack();
      if (talk && !led && clock - lastSound > FEEL.leaveTalking) { talk = false; brain.state('idle'); }
      brain.step(dt);
      if (talk && brain.speaks) lastSound = clock;
      const l = round(clamp(brain.out.ch.voice || 0) * 20) / 20; if (l !== shownLevel) { shownLevel = l; el.style.setProperty('--ui-stage-level', String(l)); }
      hold += dt;
    }
    /* The button goes when the sound is heard after all. With the option it comes by itself for one case only, which cannot be
       an idle context: the app's own Web Audio is not running while the app has been saying something for a moment. */
    function listenFor(dt, v) {
      if (brain.now.state !== 'talking') sounding = false;
      const shut = !!(ear && ear.blocked && ear.blocked());
      if (prompt) { if (asked ? v !== null && v > .03 : !shut) unprompt(); return; }
      if (!o.unmute || !sounding || !shut) { heldFor = 0; return; }
      heldFor += dt; if (heldFor >= .6) showPrompt();
    }
    /* A real button on the character. Its presses stay with it: neither the tap of the stage nor a button around it hears them. */
    function showPrompt() {
      if (prompt || over) return;
      const keep = (e) => e.stopPropagation(), words = unmuteWords();
      prompt = node('button', { class: 'ui-btn ui-stage__unmute', type: 'button', 'aria-label': words, title: words, on: { click: unmuteTap, pointerdown: keep, pointerup: keep, keydown: keep, keyup: keep } }, UI.icon('play'), node('span', { text: words }));
      el.append(prompt); el.setAttribute('role', 'group');                  // what is inside a picture is not read out
      UI.announce(words, el); emit('blocked', { blocked: true });
    }
    function unprompt() {
      turn++; heldFor = 0; asked = false; onTap = null; if (!prompt) return;
      const focused = prompt.contains(doc.activeElement); prompt.remove(); prompt = null; el.setAttribute('role', 'img');
      if (focused) { let to = el.parentElement && el.parentElement.closest('button, a[href], [tabindex]'); if (!to) { to = el; el.tabIndex = -1; el.addEventListener('blur', () => el.removeAttribute('tabindex'), { once: true }); } to.focus({ preventScroll: true }); }
      emit('blocked', { blocked: false });
    }
    /* Everything here runs inside the tap, which is the only time a browser lets sound start. */
    function unmuteTap(e) {
      e.preventDefault(); e.stopPropagation();
      const retry = onTap; unprompt(); const mine = turn;
      try { if (ear && ear.wake) ear.wake(); if (shared && users) resume(shared); } catch (err) { global.console.warn('stage: the sound cannot be started: ' + err.message); }
      if (!retry) { rest(); return; }
      // A play() that a newer sound of the app cut short did not fail.
      const failed = (e) => { rest(); if (mine === turn && !(e && e.name === 'AbortError')) blocked(retry); };
      try { const got = retry(); if (got && got.then) got.then(rest, failed); else rest(); } catch (err) { global.console.warn('stage: ' + ((err && err.message) || err)); failed(err); }
    }
    function blocked(retry) {
      if (over) return me; if (retry === false) { unprompt(); return me; }
      turn++; asked = true; onTap = typeof retry === 'function' ? retry : null; showPrompt(); return me;
    }
    function heard(v) {
      if (v > .03) { lastSound = clock; if (!led && !talk) { talk = true; brain.state('talking'); } }
      brain.level(v);
    }
    /* Mouth shapes read from the sound itself, by a reader such as the part lips: { open(node), read(seconds) → a viseme or
       nothing, close() }. It is opened at the first word and only asked while a mouth can show it; a shape the app gives wins. Without an answer, or after a fault, loudness goes on. */
    function readLips(dt, v) {
      try {
        const n = ear && ear.node && doll && doll.lips && !still && el.dataset.uiFar === undefined ? ear.node() : null;
        if (tapped && n !== tapped) { tapped = null; mouths.close(); }
        if (!n || brain.now.state !== 'talking') return;
        if (!tapped) { tapped = n; mouths.open(n); }
        const got = mouths.read(dt); if (got === null || got === undefined || clock - told < FEEL.voiceLost) return;
        brain.viseme(v <= .03 ? 'sil' : got);
      } catch (e) { tapped = tapped || ear; lips(null); global.console.warn('stage: mouth shapes from the sound stopped, loudness goes on: ' + ((e && e.message) || e)); }
    }
    function lips(reader) { const old = tapped && mouths; tapped = null; mouths = reader && typeof reader.read === 'function' ? reader : null; if (old) { try { old.close(); } catch (e) { /* it is gone either way */ } } }
    /* Behind a dialog that takes the page, or under something in full screen. A character inside a dialog is asked by what lies on it. */
    const holds = (box) => { for (let n = el; n;) { if (box.contains(n)) return true; const root = n.getRootNode(); n = root && root.host; } return false; };        // also from inside a shadow root
    let covers = [];
    function isCovered() {
      covers = [];
      const full = doc.fullscreenElement; if (full && !holds(full)) return true; if (brain.now.state === 'talking') return false;           // a mouth that stops beside running sound looks broken
      const modal = (x) => { try { return x.matches(':modal'); } catch (e) { return false; } }, all = [...doc.querySelectorAll('dialog[open]')].filter(modal);
      covers = all.filter((x) => !holds(x)); if (!covers.length) return false;
      if (!all.some(holds)) return true;
      const b = el.getBoundingClientRect(), hit = doc.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2), on = hit && hit.closest('dialog'); return !!on && !holds(on);
    }
    /* At rest nothing runs, not even a timer. What ends the rest calls nudge(): it comes into view, what lay on it is closed or taken
       away, its sound starts, words come in, its state changes. */
    function nudge() { if (turnAt !== Infinity) return; moves.disconnect(); turnAt = lookAt = 0; lived = global.performance.now(); wake(); }        // the rest itself is not made up for
    const lids = global.ResizeObserver ? new global.ResizeObserver(() => { if (covers.some((x) => !x.isConnected || !x.open)) nudge(); }) : null;
    const moves = new global.MutationObserver(() => { if (covers.some(holds) || covers.some((x) => !x.isConnected)) nudge(); });       // put into the dialog itself
    function lieDown() {
      turnAt = Infinity; if (lids) lids.disconnect(); moves.disconnect();
      if (covers.length) { if (lids) covers.forEach((x) => lids.observe(x)); moves.observe(doc.documentElement, { childList: true, subtree: true }); } return Infinity;
    }
    doc.addEventListener('close', nudge, true); doc.addEventListener('fullscreenchange', nudge);
    const quietEar = () => !ear || (!!ear.silent && ear.silent());
    /* Nothing is drawn, but what is being said goes by. */
    function pass(seconds) { for (let left = seconds; left > 1e-3; left -= .5) step(min(left, .5)); hold = 0; }
    const goesOn = () => talk || !!flash || brain.reading;
    let passed = false;                  // words came in while no drawing did, and took their time with them
    /* A hidden tab gets no drawings at all: on the way back, and when words come in meanwhile, the time that is gone is gone, so that no old words are said. */
    function catchUp(rest) {
      const t = global.performance.now(), gone = t - lived;
      if (join || o.clock === 'manual' || !goesOn()) { lived = t; return false; }
      if (gone < 1500 && !rest) { if (rest !== undefined) lived = t; return false; }        // only a drawing gives this little time by itself; between two words it adds up
      lived = t; pass(min(gone / 1000, 60)); return true;
    }
    /* A clock that is stepped by hand cannot know that its tab was hidden, or its timer held back: what it was not given of that time goes by here. */
    let hidMark = hiddenMs(), hidSteps = 0;
    function catchHidden(ms) {
      if (join || o.clock !== 'manual') return;
      const all = hiddenMs(), owe = all - hidMark - hidSteps - ms; if (doc.hidden) hidSteps += ms;
      if (!goesOn() || !doc.hidden || owe > 1500) { hidMark = all; hidSteps = 0; }           // settled once, by the first step after it
      if (goesOn() && owe > 1500) pass(min(owe / 1000, 60));
    }
    /* fps: a number, or one for each state ({ idle: 8 }). */
    const rate = () => clamp(num(plain(o.fps) ? o.fps[brain.now.state] : o.fps), 0, 240);
    /* The page's clock. It draws less often while nothing much moves, and rests when nobody can see it. */
    function onFrame(dt, at) {
      if (turnAt === Infinity) return Infinity;
      const cap = rate() ? 1000 / rate() : 0; owed = min(owed + dt, max(.5, cap / 700));             // never more than a moment is made up for
      if (at < turnAt - 9) return turnAt - at;
      if (catchUp(passed)) owed = 0; passed = false;
      dt = owed; owed = 0; turnAt = (at - turnAt < cap ? turnAt : at) + cap;             // counted from when it was due: a drawing a little early does not make one more
      if (at >= lookAt) { lookAt = at + 250; covered = isCovered(); }
      if (!seen || covered) {
        if (goesOn()) { pass(dt); turnAt = at + 150; return 150; }
        if (quietEar()) { cut = false; quiet = 9; return lieDown(); }                  // silent for sure: what was cut off is over
        let v = 0; try { v = ear.read(); } catch (e) { ear = null; } if (v > .03 || cut) pass(dt); turnAt = at + 200; return 200;               // only listened to
      }
      draws(dt, at, cap); if (cap) return max(0, turnAt - at);
      // With nothing to listen to, it need not be asked again before it would draw.
      return quietEar() && !micEar ? (still ? 100 : max(0, due - at)) : 0;
    }
    function draws(dt, at, cap) {
      const began = global.performance.now();
      for (; dt > .5; dt -= .5) step(.5);
      step(dt); if (!hold) return;
      if (at < due) return;
      const d = hold; hold = 0; paint(d); if (!cap) watch(dt, global.performance.now() - began, at);
      /* Asked after it is drawn: only then the character knows what is still on its way. */
      gap = rig && rig.style === 'stepped' ? 1000 / rig.rate : tier > 1 ? 66 : brain.out.calm ? 45 : tier ? 33 : 0; due = at + gap - 4;
    }
    /* Too slow for two seconds, beside what was asked for: draw less. It tries the better way once more, later. */
    function watch(dt, cost, at) {
      if (dt <= 0 || dt > .25) return; spent += dt * 1000; late += max(0, dt * 1000 - gap); frames++;
      if (spent < 2000) return; const mean = late / frames; spent = late = frames = 0;
      if (mean > 24 && tier < 2 && !(rig && rig.style === 'stepped') && cost > 3) { tier++; tierAt = at; size(); }
      else if (tier && !risen && at - tierAt > 20000) { risen = true; tier--; size(); }
    }

    const see = global.IntersectionObserver ? new global.IntersectionObserver((l) => { seen = l[l.length - 1].isIntersecting; if (seen) { nudge(); turnAt = lookAt = 0; wake(); } }) : null; if (see) see.observe(el);
    const fit = global.ResizeObserver ? new global.ResizeObserver(() => { size(); again(); }) : null; if (fit) fit.observe(el);
    const calm = global.matchMedia ? global.matchMedia('(prefers-reduced-motion: reduce)') : null;
    const change = () => { const s = lessMotion(); if (s !== still) { still = s; rebuild(); if (still) settle(); else paint(0, true); } };
    if (calm && calm.addEventListener) calm.addEventListener('change', change);
    const attr = new global.MutationObserver(change); attr.observe(doc.documentElement, { attributes: true, attributeFilter: ['data-motion'] });
    /* A lost canvas comes back by itself, unless somebody prevents it; what was painted before is gone with it. */
    const back = () => { if (doll) doll.reset(true); again(); };
    canvas.addEventListener('contextrestored', back);
    /* A press is told to the app and changes nothing about where it goes: the button around it still works. */
    const tap = (e) => { emit('tap', { event: e }); brain.poke(); brain.play('notice'); };
    el.addEventListener('click', tap);
    const words = () => { label(); if (prompt) { const s = unmuteWords(); prompt.title = s; prompt.setAttribute('aria-label', s); prompt.lastChild.textContent = s; } }; doc.addEventListener('ui-strings', words);

    /* The text being read aloud, silently, is over: cut off by a say, a stop or the next one. */
    function unread() { reading = null; if (brain.reading) { brain.stop(); if (quiet >= FEEL.afterStop) lastSound = -9; } }
    function read(options) {
      unread();
      sounding = false; const text = pacer(options), mine = { open: true }; if (!over) reading = mine;
      const speak = (words, ms) => {
        if (!words.length) return;
        cut = false; lastSound = clock; if (soft || flash) { led = held = soft = false; flash = 0; }          // words are a surer sign than a wait that still says thinking, or an error that is over
        if (!led && !talk) { talk = true; brain.state('talking'); }
        brain.feed(words.map((w) => ({ text: w.text, start: w.start - ms, end: w.end - ms }))); nudge();
      };
      const voice = {
        add(chunk) { if (reading === mine && mine.open && chunk !== null && chunk !== undefined) { passed = catchUp() || passed; catchHidden(0); const ms = clock * 1000; speak(text.add(String(chunk), ms, !brain.reading), ms); } return voice; },
        end() { if (reading === mine && mine.open) { passed = catchUp() || passed; catchHidden(0); mine.open = false; const ms = clock * 1000; speak(text.end(ms, !brain.reading), ms); } return voice; },
        stop() { if (reading !== mine) return; unread(); if (talk && quiet >= FEEL.afterStop) { talk = false; brain.state('idle'); } }        // a sound that goes on keeps it talking
      };
      return voice;
    }

    /* speak(text): in the voice of the device, with the mouth on the words. Where there is no voice it is read without sound, so
       the character talks either way; `done` says which: 'end', 'stopped', or why there was none. */
    let spoken = null;
    function speak(text, options) {
      if (spoken) spoken.stop(); text = String(text === null || text === undefined ? '' : text).trim(); const mine = spoken = aloud(text, options); let silent = null;
      const done = mine.started.then(async (heardIt) => {
        if (over || spoken !== mine) return 'stopped';
        if (heardIt) { unread(); posed = null; cut = false; if (!led) talk = true; brain.state('talking'); lastSound = clock; brain.say({ words: mine.words }, mine.clock); nudge(); const why = await mine.done; if (spoken === mine) { spoken = null; brain.stop(); lastSound = -9; } return why; }
        const why = await mine.done; spoken = null; if (why === 'stopped') return why; silent = read(options && num(options.rate) > 0 ? { pace: 2.5 * options.rate, behind: Infinity } : { behind: Infinity }); silent.add(text); silent.end(); return why;
      });
      return { done, stop() { if (silent) silent.stop(); if (spoken === mine) { spoken = null; mine.stop(); brain.stop(); lastSound = -9; } } };
    }
    /* A reaction is a movement and a mood that goes again, unless the app has set another one meanwhile. */
    let reacting = 0;
    function react(name) {
      const r = own(REACTIONS, name) ? REACTIONS[name] : null; if (!r) return false; brain.poke(); const mine = ++reacting, before = keep.mood || 'neutral', amount = keep.much; brain.mood(r[1]); el.dataset.uiMood = r[1]; brain.play(r[0]); if (still) settle();
      global.setTimeout(() => { if (over || mine !== reacting || (keep.mood || 'neutral') !== before) return; el.dataset.uiMood = brain.mood(before, amount); if (still) settle(); }, r[2]); return true;
    }
    /* Reactions that come from a text: not one on top of the other, as nobody nods at every sentence. */
    let acted = -9; const act = (name) => { if (name && clock - acted > FEEL.between && react(name)) acted = clock; };
    /* reply(options): a whole reply of a model, as it comes. It thinks while there is reasoning, works while there is a tool, talks with the
       answer and reacts to what it says. The verbs are those of UIComponents.markdown, so one loop feeds both. Marks of reasoning in the
       text are understood when the part thinking is loaded. */
    function reply(options = {}) {
      const judge = options.sense || sense, voice = read(options); let raw = '', taken = 0, half = '', sentence = '', code = false, doing = '', open = true;
      const be = (s) => { if (s === doing) return; doing = s; if (s) { lead(s); held = soft = true; } };
      const ended = () => { const got = sentence.trim() && judge(sentence.trim()); sentence = ''; if (got && !brain.cue(got)) act(got); };
      /* Word by word: code is not read out, signs of form are not said, and a sentence is judged when it ends. */
      const answer = (text, last) => {
        const all = half + text, words = all.match(/[^\s。！？]*[。！？]|\S+\s+|\s+/g) || []; half = all.slice(words.join('').length); if (last && half) { words.push(half); half = ''; }
        words.forEach((word) => {
          if (/```|~~~/.test(word)) { code = !code; return; } if (code) return; if (/\S/.test(word)) be('');
          voice.add(sayable(word)); sentence += word; if (/[.!?…。！？]["'”’)*_]*\s*$|\n/.test(word)) ended();
        });
      };
      const parts = (more) => {
        const all = UI.splitThinking ? UI.splitThinking(raw, { open: more }) : [{ kind: 'text', text: raw }], text = all.filter((x) => x.kind === 'text').map((x) => x.text).join('\n'), now = all[all.length - 1];
        if (now && !now.closed && now.kind !== 'text') be(now.kind === 'tool' ? 'working' : 'thinking'); const fresh = text.slice(taken); taken = max(taken, text.length); answer(fresh, !more);
      };
      const over = (fn) => { if (!open) return; open = false; fn(); };
      const me = {
        push(piece) { if (open) { raw += piece; parts(true); } return me; }, think() { if (open) be('thinking'); return me; }, tool({ state } = {}) { if (open) be(/^(done|failed|denied)$/.test(state) ? 'thinking' : 'working'); return me; },
        done() { over(() => { parts(false); if (sentence) ended(); voice.end(); if (doing) handBack(); }); return me; },
        stop() { over(() => { voice.stop(); if (doing) handBack(); }); },
        fail() { over(() => { voice.stop(); lead('error'); held = true; flash = clock + FEEL.failed; }); }
      };
      return me;
    }
    /* The words that are being said, in an element of the app: a line at a time, the word of the moment marked. */
    const line = { el: o.captions && o.captions.nodeType === 1 ? o.captions : null, long: 0, ended: false };
    function caption({ text }) {
      if (!line.el || !text) return; if (line.ended || line.long + text.length > 46) { line.el.replaceChildren(); line.long = 0; }
      const last = line.el.querySelector('[data-ui-now]'); if (last) delete last.dataset.uiNow; if (line.long) line.el.append(' '); line.el.append(node('span', { 'data-ui-now': '' }, text)); line.long += text.length + 1; line.ended = LONG.test(text);
    }
    const uncaption = () => { if (!line.el) return; const last = line.el.querySelector('[data-ui-now]'); if (last) delete last.dataset.uiNow; line.ended = true; };
    /* The eyes follow the pointer while it moves near by, and let go of it when it rests. */
    let gazeAt = 0; const gaze = (e) => { if (e.pointerType === 'touch' && e.type === 'pointermove' && !e.buttons) return; const b = el.getBoundingClientRect(), x = (e.clientX - b.left - b.width / 2) / (b.width * 1.6), y = (e.clientY - b.top - b.height / 2) / (b.height * 1.6); brain.look(clamp(x, -1, 1), clamp(y, -1, 1)); global.clearTimeout(gazeAt); gazeAt = global.setTimeout(() => brain.look(...(keep.look || [null])), 1400); };
    const eyesOn = (on) => { doc[on ? 'addEventListener' : 'removeEventListener']('pointermove', gaze, { passive: true }); if (!on) { global.clearTimeout(gazeAt); brain.look(...(keep.look || [null])); } };

    /* The state a followed wait asks for holds like one the app sets. */
    function lead(s) { sounding = false; posed = null; cut = false; led = true; talk = false; const got = brain.state(s); if (still) settle(); return got; }
    /* Back to its own guess, without cutting off what is still being said or heard. soon: the first words are on their way. */
    function handBack(soon) {
      led = held = soft = false; flash = 0; posed = null;
      talk = !!soon || brain.saying || clock - lastSound < FEEL.voiceLost; if (talk) lastSound = clock;
      brain.state(talk ? 'talking' : 'idle'); if (still) settle();
    }
    let unfollow = () => {};
    function follow(wait, map) {
      if (over) return () => {};
      const had = following; unfollow(); if (!wait) { if (had && held) handBack(); return () => {}; }
      const mine = following = {}; let last = null;
      const off = () => { if (following !== mine) return; unfollow(); if (held) handBack(); };
      const change = (e) => {
        const failed = e.phase === 'failed', key = failed ? 'failed' : e.state; if (following !== mine || key === last) return; last = key;       // that it takes long changes nothing
        let to = map && own(map, key) ? map[key] : own(FOLLOWS, key) ? FOLLOWS[key] : 'working'; if (typeof to === 'function') to = to(e);
        if (to === null || to === undefined) { if (flash) handBack(); return; }                    // the failure is over all the same
        flash = 0; soft = false;
        if (to === 'auto') { handBack(); return; }
        lead(to); held = true; soft = to === 'thinking' || to === 'working' || key === 'queued';
        if (failed) flash = clock + FEEL.failed;
      };
      const offs = []; unfollow = () => { offs.forEach((f) => f()); following = null; unfollow = () => {}; };
      offs.push(wait.on('state', change));
      // A failure keeps its short time. A wait that is over already says so at once, and then there is nothing to follow.
      offs.push(wait.on('end', () => { if (following !== mine) return; unfollow(); if (!flash && (last !== null || held)) handBack(reading && reading.open); }));
      if (following === mine) change({ state: wait.state, phase: wait.phase });
      return off;
    }

    const clipOf = (clip) => cleanClip(typeof clip === 'string' && rig ? rig.clips[clip] || CLIPS[clip] : clip);
    const momentOf = (c, ms, plain = bare()) => { const m = { ch: {}, art: {}, hide: {}, order: {}, mask: {}, bare: plain }; at(c, clamp(num(ms), 0, c.length), m); m.mouth = m.art.mouth || 'closed'; return m; };
    const films = new Set();
    /* A stand-in: the same character with the same scenes, on sheets of its own and moved by hand, so that a film can be made of it while
       the one on the page goes on. draw(g, side, seconds) goes on by that much and paints it. */
    function standIn() {
      if (!art) throw new Error('there is no character to film');
      const p = puppet(art[0], art[1]), plain = bare(), b = make(art[0], p, { tell() {}, still: false, lips: () => p.lips, personality: { sleep: false } }), sheet = doc.createElement('canvas'), to = sheet.getContext('2d'), events = eventsOf(), nudge = (way, much) => events.start(nudgeOf(way, much)), touches = touchesOf({ hit: p.hit, press: p.press, nudge }), world = { anchors: {} }; let time = 0, calm = 0;
      const scenery = (k) => { const s = seats[k].scene; if (!s || !s.art || seats[k].el.hasAttribute('data-ui-off')) return null; const doll = puppet(...s.art); return (side, dt) => { const m = { ch: { voice: b.out.ch.voice || 0 }, art: {}, hide: {}, order: {}, mask: {}, mouth: 'closed' }; Object.keys(s.loops).forEach((n) => { const l = s.loops[n], v = time / l.seconds + l.from; m.ch[n] = l.wave(v - floor(v)); }); doll.draw(to, side, m, dt, true); }; };
      const back = scenery('back'), front = scenery('front');
      return {
        move: events.start,
        /* What happens to its soft parts, at a place of the package (docs/parts/stage.soft.md). Each gives the names of the parts it landed on. */
        hit(o) { const on = p.hit(o), t = o.to || [0, 0], l = Math.hypot(num(t[0]), num(t[1])); if (on.length && num(o.nudge) && l) nudge([t[0] / l, t[1] / l], o.nudge * num(o.hard, 1)); return on; },
        press: p.press, touch: touches.start,
        /* Which way weight pulls, and how the host has moved and turned the picture, or a part of the figure that regions name in `on`. */
        gravity(way) { world.gravity = way || undefined; }, carry(place, part) { if (part) { if (place) world.anchors[part] = place; else delete world.anchors[part]; } else world.figure = place || undefined; },
        state: b.state, say: b.say, level: b.level, look: b.look, stop: b.stop, get speaking() { return b.now.mouth !== 'closed' && b.now.state === 'talking'; },
        react(name) { const r = own(REACTIONS, name) && REACTIONS[name]; if (r) { b.mood(r[1]); b.play(r[0]); calm = time + r[2] / 1000; } },
        draw(g, side, dt) {
          if (sheet.width !== side) sheet.width = sheet.height = side; time += dt; if (calm && time > calm) { calm = 0; b.mood('neutral'); } b.step(dt); b.out.bare = plain; touches.step(dt); b.out.push = events.step(dt); b.out.world = world;
          const put = (paint) => { if (paint) { paint(side, dt); g.drawImage(sheet, 0, 0, side, side); } }; put(back); put(() => p.draw(to, side, b.out, dt, true)); put(front);
        }
      };
    }
    /* A clip as a video file, from a canvas and puppets of its own: the one on the page is left alone, and what changes there
       while it records does not change the film. destroy() ends it. */
    async function film(clip, options = {}) {
      await me.ready; if (art && art[1].whole) await art[1].whole;
      const side = clamp(round(num(options.size, 512)), 64, 1920) & ~1, type = filmType(side), c = clipOf(clip), plain = bare();
      if (!type) throw new Error('this browser cannot record video');
      if (!c) throw new Error('no such movement');
      if (!art) throw new Error('there is no character to film');
      const fps = clamp(num(options.fps, 30), 1, 60);
      const sheet = () => { const s = doc.createElement('canvas'); s.width = s.height = side; return [s, s.getContext('2d')]; };
      const [out, g] = sheet(), disc = global.getComputedStyle(el.querySelector('.ui-stage__disc')).backgroundColor;
      const back = options.back === undefined ? disc || 'black' : options.back;
      /* One layer of the picture: a puppet of its own on a sheet of its own. */
      const layer = ([what, pictures], moment) => { const [s, to] = sheet(), p = puppet(what, pictures); let was = 0; return (ms) => { p.draw(to, side, moment(ms), (ms - was) / 1000, true); was = ms; g.drawImage(s, 0, 0); }; };
      const scenery = (k) => {
        const s = seats[k].scene; if (!s || !s.art || seats[k].el.hasAttribute('data-ui-off')) return null;
        return layer(s.art, (ms) => { const m = { ch: { voice: 0 }, art: {}, hide: {}, order: {}, mask: {}, mouth: 'closed' }; Object.keys(s.loops).forEach((n) => { const l = s.loops[n], v = ms / 1000 / l.seconds + l.from; m.ch[n] = l.wave(v - floor(v)); }); return m; });
      };
      const layers = [scenery('back'), layer(art, (ms) => momentOf(c, ms, plain)), scenery('front')].filter(Boolean);
      const paint = (ms) => { g.clearRect(0, 0, side, side); if (back && back !== 'none') { g.fillStyle = 'black'; g.fillRect(0, 0, side, side); g.fillStyle = back; g.fillRect(0, 0, side, side); } layers.forEach((draw) => draw(ms)); };
      const end = new global.AbortController(), from = options.signal, cut = () => end.abort();
      if (over || (from && from.aborted)) cut(); if (from) from.addEventListener('abort', cut); films.add(end);
      let blob; try { blob = await tape(out, type[0], fps, c.length, paint, end.signal); } finally { films.delete(end); if (from) from.removeEventListener('abort', cut); }
      return { blob, type: blob.type, ext: type[1], seconds: c.length / 1000 };
    }

    brain = make(null, null); tell('state', { state: 'idle', idle: 'attentive' });
    const me = {
      el,
      state(s) { sounding = false; posed = null; cut = false; held = soft = false; flash = 0; if (s === 'auto') { led = false; talk = false; return brain.state('idle'); } led = true; talk = false; const got = brain.state(s); sounding = got === 'talking'; if (still) settle(); return got; },
      mood(m, amount) { reacting++; keep.mood = m; keep.much = amount; const got = brain.mood(m, amount); el.dataset.uiMood = got; if (still) settle(); return got; },
      level(v) { cut = false; if (num(+v) > .03) sounding = true; heard(clamp(num(+v))); return me; }, hear(v) { brain.hear(v); return me; }, viseme(v) { if (shapeOf(v) !== 'closed') { cut = false; sounding = true; } lastSound = told = clock; if (!led && !talk && shapeOf(v) !== 'closed') { talk = true; brain.state('talking'); } brain.viseme(v); return me; },
      say(given, time) { unread(); sounding = true; cut = false; lastSound = clock; if (!led && !talk) { talk = true; brain.state('talking'); } return brain.say(given, time || (ear && ear.time && ear.time()) || undefined); },
      stop() { if (spoken) { spoken.stop(); spoken = null; } sounding = false; unprompt(); if (ear && (talk || quiet < FEEL.afterStop)) { cut = true; quiet = 0; } reading = null; lastSound = -9; brain.stop(); if (talk) { talk = false; brain.state('idle'); } return me; },
      look(x, y) { keep.look = x === null || x === undefined ? null : [x, y]; brain.look(x, y); return me; }, play: (c, more) => brain.play(c, more), poke() { brain.poke(); return me; }, idle(n) { brain.idle(n); return me; },
      avatar(what) { me.ready = avatar(what); return me.ready; },
      audio(src) { if (ear) ear.end(); cut = false; quiet = 9; try { ear = listen(src, nudge); nudge(); } catch (e) { ear = null; emit('error', { error: e, where: 'audio', word: 'audio' }); } return !!ear; },
      mic(src) { if (micEar) micEar.end(); try { micEar = listen(src); } catch (e) { micEar = null; } return !!micEar; },
      lips(reader) { lips(reader); return me; },
      read, reply, speak, react, watch(on = true) { eyesOn(!!on); return me; }, follow, blocked,
      scene,
      /* One moment of a clip and nothing else, for an editor or an export: the character at rest, with the clip added. */
      pose(clip, ms, seconds = 0) {
        const c = clipOf(clip); if (!c || !doll || !ctx) return false;
        const m = momentOf(c, ms); if (!seconds) doll.reset();
        try { doll.draw(ctx, W, m, num(seconds), true); } catch (e) { return false; } posed = [c, ms]; return true;
      },
      film, standIn,
      on(type, fn) { listeners.set(type, (listeners.get(type) || []).concat(fn)); return () => listeners.set(type, (listeners.get(type) || []).filter((f) => f !== fn)); },
      supports() { return { rig: !!doll, lips: !!doll && doll.lips && el.dataset.uiFar !== '', channels: doll ? doll.channels() : [], clips: Object.keys(CLIPS).concat(rig ? Object.keys(rig.clips) : []), reactions: Object.keys(REACTIONS), moods: rig && rig.moods ? ['neutral'].concat(rig.moods.filter((m) => m !== 'neutral')) : Object.keys(MOODS), states: STATES.slice(), canvas: !!ctx, film: !!ctx && !!filmType(), motion: !still }; },
      /* step(0) only asks: no time has passed, so nothing is drawn. (A drawing without time is one that arrives at once.) */
      step(ms) { const was = posed; posed = null; catchHidden(num(ms)); let left = num(ms) / 1000; while (left > 1e-6) { const d = min(left, 1 / 60); step(d); left -= d; } const d = hold; hold = 0; if (d || was) paint(d); return brain.out; },
      get problem() { return problem; },
      /* A promise: true once the sheets of frames, which come after the character, are there too; false when one is missing. */
      get whole() { return Promise.resolve(me.ready).then((ok) => (ok && art && art[1].whole !== undefined ? art[1].whole : !!ok)); },
      get now() { return Object.assign({ still: !doll }, brain.now); }, get canvas() { return canvas; }, ready: null,
      destroy() { if (over) return; if (art) Object.values(art[1]).forEach(forget); if (spoken) spoken.stop(); spoken = null; eyesOn(false); unprompt(); over = true; films.forEach((f) => f.abort()); reading = null; unfollow(); if (homes.get(host) === me) homes.delete(host); if (load) load.abort(); Object.keys(seats).forEach((k) => { if (seats[k].load) seats[k].load.abort(); seats[k].scene = null; seats[k].el.replaceChildren(); }); cast.delete(onFrame); leave(); if (lids) lids.disconnect(); moves.disconnect(); doc.removeEventListener('close', nudge, true); doc.removeEventListener('fullscreenchange', nudge); if (see) see.disconnect(); if (fit) fit.disconnect(); if (calm && calm.removeEventListener) calm.removeEventListener('change', change); attr.disconnect(); doc.removeEventListener('ui-strings', words); lips(null); if (ear) ear.end(); if (micEar) micEar.end(); el.remove(); }
    };
    homes.set(host, me);
    let leave = () => {};
    if (o.audio) me.audio(o.audio);
    if (o.lips) lips(o.lips);
    if (o.watch) eyesOn(true);
    if (join) leave = join(onFrame, (ms) => me.step(ms)); else if (o.clock !== 'manual') { cast.add(onFrame); wake(); }
    me.avatar(o.avatar);
    ['back', 'front'].forEach((k) => { if (o[k]) scene(k, o[k]); });
    return me;
  }
