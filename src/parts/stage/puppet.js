  /* ---- The puppet: a rig and a moment, drawn ---- */

  const ONE = [1, 0, 0, 1, 0, 0];
  const mul = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
  const canvasOf = (w, h) => { const c = doc.createElement('canvas'); c.width = w; c.height = h; return c; };

  function puppet(rig, pictures, whole) {
    const parts = rig.parts, by = new Map(parts.map((p) => [p.id, p])), used = new Set();
    parts.forEach((p) => { Object.keys(p.moves).forEach((c) => used.add(c)); if (plain(p.swap) && p.swap.by) used.add(p.swap.by); });
    const depth = (p) => { let n = 0; for (let q = p; q.parent !== undefined; q = by.get(q.parent)) n++; return n; };
    const order = parts.slice().sort((a, b) => depth(a) - depth(b)), world = new Map(), springs = new Map(), stirs = stirsOf(), paths = new Map(), sprites = new Map();
    /* Faces that are bent, by their drawing. */
    const faces = new Map(); parts.forEach((p) => Object.values(p.arts).forEach((a) => { if (a.face) { faces.set(a, bend(a, a.at.slice(2), pictures)); bends(a.face).forEach((c) => used.add(c)); } }));
    const lips = parts.find((p) => plain(p.swap) && p.swap.by === 'mouth' && Object.keys(p.arts).length > 1), speaks = () => !!lips || [...faces.keys()].some((a) => a.face.mouth && faces.get(a).speaks !== 'still');          // asked anew: a sheet of frames may come later
    const colour = (c) => (typeof c === 'string' ? (own(rig.palette, c) ? rig.palette[c] : c) : 'transparent');
    const path = (s) => { let p = paths.get(s.path); if (!p) { p = new global.Path2D(s.path); paths.set(s.path, p); } return p; };
    const size = rig.size, face = whole ? { x: rig.size[0] / 2, y: rig.size[1] / 2, w: max(rig.size[0], rig.size[1]) } : rig.focus; let cells = null;

    /* Which drawing of a part is due: a clip's word, the mouth, or a channel past its marks. */
    function drawing(p, m) {
      const forced = [p.id].concat(p.tags).map((k) => m.art[k]).find((v) => v !== undefined);
      if (forced !== undefined && own(p.arts, forced)) return forced;
      const s = p.swap; let name = 'rest';
      if (plain(s) && s.by === 'mouth') name = own(p.arts, m.mouth) ? m.mouth : (INSTEAD[m.mouth] || []).concat('rest').find((k) => own(p.arts, k));
      else if (plain(s) && Array.isArray(s.at)) { const v = m.ch[s.by] || 0; s.at.forEach((x) => { if (Array.isArray(x) && v >= num(x[0]) && own(p.arts, x[1])) name = x[1]; }); }
      return own(p.arts, name) ? name : Object.keys(p.arts)[0];
    }

    function place(m, dt) {
      const late = [];
      order.forEach((p) => {
        let x = 0, y = 0, rot = 0, sx = 1, sy = 1, skew = 0, op = p.opacity;
        Object.keys(p.moves).forEach((c) => { const v = m.ch[c] || 0; if (!v) return; const w = p.moves[c]; x += (w.x || 0) * v; y += (w.y || 0) * v; rot += (w.rotate || 0) * v; sx += (w.scaleX || 0) * v; sy += (w.scaleY || 0) * v; skew += (w.skewX || 0) * v; op += (w.opacity || 0) * v; });
        const up = p.parent !== undefined ? world.get(p.parent).m : ONE;
        if (p.lag) {                                                                           // hair, ears, a tail: they arrive later and settle last
          const px = up[0] * p.pivot[0] + up[2] * p.pivot[1] + up[4], py = up[1] * p.pivot[0] + up[3] * p.pivot[1] + up[5], pr = Math.atan2(up[1], up[0]) * 180 / PI;
          let s = springs.get(p.id); if (!s) { s = { x: px, y: py, r: pr, vx: 0, vy: 0, vr: 0 }; springs.set(p.id, s); }
          const k = p.lag.hz * 2 * PI, d = 2 * p.lag.damp * k;
          for (let left = min(dt, .1); left > 1e-5; left -= 1 / 120) { const h = min(left, 1 / 120); s.vx += (k * k * (px - s.x) - d * s.vx) * h; s.x += s.vx * h; s.vy += (k * k * (py - s.y) - d * s.vy) * h; s.y += s.vy * h; s.vr += (k * k * (pr - s.r) - d * s.vr) * h; s.r += s.vr * h; }
          if (!(s.x - s.x === 0 && s.r - s.r === 0 && s.y - s.y === 0)) springs.delete(p.id);
          else if (rig.pixel) { x += clamp(s.x - px, -1.4, 1.4) * p.lag.shift; y += clamp(s.y - py, -1.4, 1.4) * p.lag.shift; }
          else { const far = clamp((s.r - pr) * p.lag.turn + ((s.x - px) * -100 / size[0]) * p.lag.shift, -p.lag.most, p.lag.most); rot += far; late.push(far * PI / 180); }
        }
        let l;
        if (rig.pixel) l = [1, 0, 0, 1, round(x), round(y)];                                    // whole cells, never turned or stretched
        else {
          const a = rot * PI / 180, co = cos(a), si = sin(a), k = Math.tan(skew * PI / 180), [cx, cy] = p.pivot;
          const q = [co * sx, si * sx, (co * k - si) * sy, (si * k + co) * sy];
          l = [q[0], q[1], q[2], q[3], cx + x - q[0] * cx - q[2] * cy, cy + y - q[1] * cx - q[3] * cy];
        }
        world.set(p.id, { m: mul(up, l), op: clamp(op) });
      });
      stirs.step(num(dt), late);
    }

    function paint(ctx, p, name, m, W) {
      const a = p.arts[name]; if (!a) return;
      if (a.face) { faces.get(a).paint(ctx, pictures, W, mul(m, [1, 0, 0, 1, a.at[0], a.at[1]]), ctx.globalAlpha); return; }
      if (a.draw) a.draw.forEach((s) => {
        const q = path(s); if (s.opacity !== undefined) { ctx.save(); ctx.globalAlpha *= clamp(num(s.opacity, 1)); }
        if (s.fill) { ctx.fillStyle = colour(s.fill); ctx.fill(q, s.rule === 'evenodd' ? 'evenodd' : 'nonzero'); }
        if (s.stroke) { ctx.strokeStyle = colour(s.stroke); ctx.lineWidth = num(s.width, 1); ctx.lineCap = s.cap === 'butt' ? 'butt' : 'round'; ctx.lineJoin = 'round'; ctx.stroke(q); }
        if (s.opacity !== undefined) ctx.restore();
      });
      else if (a.rows) ctx.drawImage(sprite(a), a.at[0], a.at[1]);
      else if (a.image) { const i = pictures[a.image]; if (a.crop) ctx.drawImage(i, a.crop[0], a.crop[1], a.crop[2], a.crop[3], a.at[0], a.at[1], a.at[2], a.at[3]); else ctx.drawImage(i, a.at[0], a.at[1], a.at[2], a.at[3]); }
    }
    /* Pixel rows become one small picture, once. */
    function sprite(a) {
      let c = sprites.get(a); if (c) return c;
      c = canvasOf(max(1, ...a.rows.map((q) => q.length)), max(1, a.rows.length)); const g = c.getContext('2d');
      a.rows.forEach((q, y) => { for (let x = 0; x < q.length; x++) if (q[x] !== '.' && q[x] !== ' ' && own(rig.palette, q[x])) { g.fillStyle = rig.palette[q[x]]; g.fillRect(x, y, 1, 1); } });
      sprites.set(a, c); return c;
    }

    /* hit(o) and press(o): a blow or a hand at o.at, a place of the package, on the soft parts of the pictures that bend. */
    function touched(what, o) {
      const got = []; parts.forEach((p) => Object.values(p.arts).forEach((a) => { const f = a.face && faces.get(a); if (!f || !drawn.has(a)) return; const m = world.get(p.id).m, det = m[0] * m[3] - m[1] * m[2] || 1, back = (x, y) => [(m[3] * x - m[2] * y) / det, (m[0] * y - m[1] * x) / det], [x, y] = back(num(o.at[0]) - m[4], num(o.at[1]) - m[5]), t = Array.isArray(o.to) ? o.to : null, r = f.touch(what, Object.assign({}, o, { at: [x - a.at[0], y - a.at[1]] }, t ? { to: back(num(t[0]), num(t[1])).concat(num(t[2])) } : {})); if (r) got.push([r, back]); })); return got;
    }
    const hit = (o) => touched('hit', o).flatMap((x) => x[0]), press = (o) => { const got = touched('press', o); return { on: got.flatMap((x) => x[0].on), to(v) { got.forEach(([h, back]) => h.to(back(num(v[0]), num(v[1])).concat(num(v[2])))); }, free() { got.forEach(([h]) => h.free()); } }; };
    const drawn = new Set();

    let last = '';
    /* draw(ctx, W, moment, dt): true when the picture changed. */
    function draw(ctx, W, m, dt, force) {
      place(m, dt);
      const list = parts.map((p) => { const tag = [p.id].concat(p.tags), hid = tag.some((k) => m.hide[k] || (m.bare && (k === 'background' || k === 'ground'))); return { p, hid, name: drawing(p, m), z: tag.map((k) => m.order[k]).find((v) => v !== undefined), mask: tag.map((k) => m.mask[k]).find((v) => v !== undefined) }; }).filter((x) => !x.hid && world.get(x.p.id).op > .004 && x.name !== undefined);
      list.sort((a, b) => (a.z !== undefined ? a.z : a.p.z) - (b.z !== undefined ? b.z : b.p.z));
      drawn.clear(); list.forEach((x) => drawn.add(x.p.arts[x.name]));
      const sign = W + '|' + list.map((x) => { const w = world.get(x.p.id); const bent = faces.get(x.p.arts[x.name]); return x.name + (bent ? bent.pose(m, dt, W / face.w, w.m) : '') + w.op.toFixed(2) + w.m.map((n) => n.toFixed(rig.pixel ? 0 : 3)).join(); }).join('|');
      if (sign === last && !force) return false; last = sign;
      let g = ctx, base;
      if (rig.pixel) {
        const scale = max(1, floor(W / face.w)), n = Math.ceil(W / scale);
        if (!cells || cells.width !== n) cells = canvasOf(n, n);
        g = cells.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, n, n); base = [1, 0, 0, 1, -round(face.x - n / 2), -round(face.y - n / 2)];
      } else { const s = W / face.w; base = [s, 0, 0, s, W / 2 - face.x * s, W / 2 - face.y * s]; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, W); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; }
      if (rig.backdrop && !m.bare && (g.fillStyle = colour(rig.backdrop))) { g.setTransform(1, 0, 0, 1, 0, 0); g.fillRect(0, 0, W, W); }
      list.forEach((x) => {
        const w = world.get(x.p.id), over = by.get(x.mask !== undefined ? (by.has(x.mask) ? x.mask : (parts.find((q) => q.tags.indexOf(x.mask) >= 0) || {}).id) : x.p.mask);
        g.save(); g.globalAlpha = w.op;
        try {
          if (over && over !== x.p) { const a = over.arts[drawing(over, m)]; if (a && a.draw && a.draw[0]) { g.setTransform(...mul(base, world.get(over.id).m)); g.clip(path(a.draw[0])); } }
          const to = mul(base, w.m); g.setTransform(...to); paint(g, x.p, x.name, to, W);
        } finally { g.restore(); }
      });
      if (rig.pixel) { const scale = max(1, floor(W / face.w)); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, W); ctx.imageSmoothingEnabled = false; ctx.drawImage(cells, 0, 0, cells.width * scale, cells.width * scale); }
      return true;
    }
    return { draw, hit, press, /* What is seen still moves, though nothing drives it any more. */ get moves() { return stirs.on || [...faces].some(([a, f]) => drawn.has(a) && f.moves); }, soft: faces.size > 0, get lips() { return speaks(); }, mouthWidth: lips ? num(lips.width, 0) : 0, has: (c) => used.has(c), channels: () => [...used], reset(all) { last = ''; springs.clear(); stirs.reset(); faces.forEach((f) => f.reset()); if (all) { sprites.clear(); cells = null; } } };
  }
