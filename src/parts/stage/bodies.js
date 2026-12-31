  /* ---- Springs: one soft part of a picture as a body of its own ----
     Based on: a height field over the picture for the shape (thickness as a dome over the distance to the edge), the elastic grid of flesh.js for the
     movement, and inverse warping by a field of shifts, the inverse found by fixed-point iteration (Chen and others, A simple fixed-point approach to
     invert a deformation field, 2008). What comes forward is magnified by the slope of its height, as a lens does (parallax to the first order). Own code.
     This file lays a small grid over the part, works out from its shape what flesh.js wants to know, and turns what comes back into shifts. It knows no
     up or down: which way weight pulls comes from outside, and the picture was drawn with that weight on it. So what is
     drawn is only how far it is from how it hangs there: a figure that stands still is its picture, dot for dot.

       const b = bodyOf(region, size, [0, 1]); b.load(mask);
       b.step(dt, [x, y, angle], [gx, gy]);      // how far what carries it has come since the picture, in dots, and the pull now, both in the world
       b.write(map);                             // adds its shifts and its light to the map of the whole picture
       b.hit({ at, to, size, hard });  b.press({ at, size }) → { to, free }

     The grid itself is laid along the pull the picture was drawn with, so a part swings the same whichever way up it was drawn.
     The part is what `size` or the mask says, and its drawn outline lies on that edge: so the outline is carried most of the way, and the movement fades out
     in a ring around it. Only where it is attached it is held: above it (seen from its weight), and on the side that `hold` names. There it fades out within. */
  const SIDES = { top: [0, -1], bottom: [0, 1], left: [-1, 0], right: [1, 0] };
  function bodyOf(s, size, drawn = [0, 1], headH = 0) {
    let B = null, T, w, h, g, mid, part, window1, field, high, light, across, spread, floor1 = null, seam1 = null, halves = null, rides = [], waves = [], shown, cells = [], held = null, half = 1;
    let was = null, speed = [0, 0], place1 = [0, 0, 0], moved = false, turn = 0, middle = [0, 0, 0], seen = [0, 0, 0];
    const turnBy = (p, a) => [p[0] * cos(a) - p[1] * sin(a), p[0] * sin(a) + p[1] * cos(a)];
    let lies = 0, down = [0, 0]; const inGrid = (x, y) => { const q = turnBy([x - mid[0], y - mid[1]], -lies); return [q[0] / g + w / 2 - .5, q[1] / g + h / 2 - .5]; };          // lies: how the grid is turned on the picture; down: the pull it was drawn with, seen from the grid
    /* How far each place of a grid is from the nearest one that is not in it. */
    const depthOf = (inside) => { const out = [], edge = []; for (let i = 0; i < inside.length; i++) { const x = i % w; if (!inside[i] && ((x && inside[i - 1]) || (x < w - 1 && inside[i + 1]) || inside[i - w] || inside[i + w])) edge.push([x, floor(i / w)]); } for (let i = 0; i < inside.length; i++) { let d = inside[i] ? 1e9 : 0; if (d) edge.forEach(([x, y]) => { d = min(d, Math.hypot(x - i % w, y - floor(i / w))); }); out.push(d); } return out; };

    /* How far a place is from an oval, and from a shape of points: below 0 inside. Both without a crease, so nothing that hangs on them has one. */
    const fromOval = (p, q, a, b) => { const k = Math.hypot(p / a, q / b), l = Math.hypot(p / a / a, q / b / b); return l > 1e-9 ? k * (k - 1) / l : -min(a, b); };
    const fromShape = (x, y, list) => { let d = 1e9, inside = false; list.forEach((b, i) => { const a = list[(i || list.length) - 1], dx = b[0] - a[0], dy = b[1] - a[1], t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1)); d = min(d, Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t)); if ((a[1] > y) !== (b[1] > y) && x < a[0] + (y - a[1]) / dy * dx) inside = !inside; }); return inside ? -d : d; };
    const even1 = (f, rounds) => { for (let r = 0; r < rounds; r++) [1, w].forEach((k) => { const o = f.slice(); for (let i = 0; i < o.length; i++) { const at = k === 1 ? i % w : floor(i / w), end = (k === 1 ? w : h) - 1; f[i] = (o[at ? i - k : i] + 2 * o[i] + o[at < end ? i + k : i]) / 4; } }); return f; };

    const even2 = (f) => { const x = new Float32Array(w * h), y = new Float32Array(w * h), o = new Float32Array(f.length); for (let i = 0; i < x.length; i++) { x[i] = f[i * 2]; y[i] = f[i * 2 + 1]; } even1(x, 5); even1(y, 5); for (let i = 0; i < x.length; i++) { o[i * 2] = x[i]; o[i * 2 + 1] = y[i]; } return o; };

    /* mask: { width, height, data }, one number for each place of the picture, 1 where something may move; or nothing. masks: those of what lies on it. */
    function load(mask, masks = {}) {
      let at = s.at, long = s.size; const read = (m, x, y) => m.data[clamp(floor(y / size[1] * m.height), 0, m.height - 1) * m.width + clamp(floor(x / size[0] * m.width), 0, m.width - 1)], may = (x, y) => (mask ? read(mask, x, y) : 1);
      if (!at || !long) { const b = [1e9, 1e9, -1e9, -1e9]; mask.data.forEach((v, i) => { if (v > .5) { const x = i % mask.width, y = floor(i / mask.width); b[0] = min(b[0], x); b[1] = min(b[1], y); b[2] = max(b[2], x + 1); b[3] = max(b[3], y + 1); } }); if (b[2] < b[0]) return; const u = size[0] / mask.width, v = size[1] / mask.height; at = [(b[0] + b[2]) / 2 * u, (b[1] + b[3]) / 2 * v]; long = [(b[2] - b[0]) * .6 * u, (b[3] - b[1]) * .6 * v]; }          // an oval around all that is white
      const a = num(s.turn) * PI / 180, c = cos(a), n1 = sin(a); half = min(long[0], long[1]); T = tunedBody(s, headH ? sqrt(long[0] * long[1]) / headH : 0); const from = own(SIDES, s.hold) && turnBy(SIDES[s.hold], a).map((v) => -v), along1 = drawn[0] || drawn[1] ? drawn : from || [0, 1]; lies = Math.atan2(-along1[0], along1[1]); down = turnBy(drawn, -lies); const c2 = cos(a - lies), n2 = sin(a - lies), ring = half * T.along, ex = Math.hypot(long[0] * c2, long[1] * n2) + ring, ey = Math.hypot(long[0] * n2, long[1] * c2) + ring, most1 = max(ex, ey) * 2;
      g = max(most1 / 44, min(most1 / 26, half / 4.5)); w = Math.ceil(ex * 2 / g) + 4; h = Math.ceil(ey * 2 / g) + 4; mid = at; const n = w * h, spot = (i) => { const q = turnBy([(i % w + .5 - w / 2) * g, (floor(i / w) + .5 - h / 2) * g], lies); return [at[0] + q[0], at[1] + q[1]]; }, each = (make1) => Float32Array.from({ length: n }, (_, i) => make1(...spot(i), i));
      const side = own(SIDES, s.hold) && turnBy(SIDES[s.hold], a), reach = side ? Math.hypot((side[0] * c + side[1] * n1) * long[0], (side[1] * c - side[0] * n1) * long[1]) : 0, spotted = Array.isArray(s.hold); held = side ? [at[0] + side[0] * reach, at[1] + side[1] * reach] : spotted ? s.hold : at;
      const heavy = Math.hypot(drawn[0], drawn[1]), up = heavy ? [-drawn[0] / heavy, -drawn[1] / heavy] : [0, 0], tall = Math.hypot(long[0] * n2, long[1] * c2), wide1 = Math.hypot(long[0] * c2, long[1] * n2), toOval = (x, y) => { const dx = x - at[0], dy = y - at[1]; return [dx * c + dy * n1, dy * c - dx * n1]; };
      part = []; for (let i = 0; i < n; i++) { const [x, y] = spot(i), [p, q] = toOval(x, y); part.push(may(x, y) > .5 && Math.hypot(p / long[0], q / long[1]) < 1 ? 1 : 0); }
      let furthest = 1; if (spotted) for (let i = 0; i < n; i++) if (part[i]) { const [x, y] = spot(i); furthest = max(furthest, Math.hypot(x - held[0], y - held[1])); }
      /* How far each place is from where it hangs, 0 to 1: that end leads and the other comes last. */
      const loose = each((x, y) => (side ? ((held[0] - x) * side[0] + (held[1] - y) * side[1]) / (reach * 2) : spotted ? Math.hypot(x - held[0], y - held[1]) / furthest : heavy ? .5 - ((x - at[0]) * up[0] + (y - at[1]) * up[1]) / tall / 2 : 0));
      /* How much of the movement shows at each place. */
      const inner = mask ? even1(Float32Array.from(depthOf(each((x, y) => (may(x, y) > .5 ? 1 : 0))), (d) => (d > 1e8 ? 1e3 : max(0, d - 1.5))), 1) : null, L = s.floor; let fx = 0, fy = 0;
      if (L) { const dx = L[1][0] - L[0][0], dy = L[1][1] - L[0][1], l = Math.hypot(dx, dy) || 1, k = (at[0] - L[0][0]) * -dy + (at[1] - L[0][1]) * dx < 0 ? -1 : 1; fx = -dy / l * k; fy = dx / l * k; }
      const above = L ? each((x, y) => ((x - L[0][0]) * fx + (y - L[0][1]) * fy) / half) : null;          // how high over the ground
      window1 = each((x, y, i) => {
        const [p, q] = toOval(x, y); let wx = p / long[0] / long[0], wy = q / long[1] / long[1]; const l = Math.hypot(wx, wy) || 1; [wx, wy] = [(wx * c - wy * n1) / l, (wx * n1 + wy * c) / l]; const top = max(0, wx * up[0] + wy * up[1]), tip = side ? max(0, -wx * side[0] - wy * side[1]) : 0, off = Math.hypot(p / long[0], q / long[1]);
        const d = fromOval(p, q, ...long) + half * (T.held * (side ? 1.6 : 1) * top * top * (1 - tip) * smooth(clamp(off * 1.4)) - .12 * tip * tip); let k = smooth(clamp((ring - d) / (ring + .18 * half)));
        if (side || spotted) k *= smooth(clamp(loose[i] * 1.2)); if (inner) k *= smooth(clamp(inner[i] * g / (.35 * half))); if (above) k *= smooth(clamp(above[i] / .12 + .5)); return k;
      });
      const free = Array.from(window1, (k) => (k > 0 ? 1 : 0)), thick = new Float32Array(n), tie = new Float32Array(n), joined = new Float32Array(n).fill(1), seam = new Float32Array(n), F = s.fold, fl = F ? max(1e-6, (F[1][0] - F[0][0]) ** 2 + (F[1][1] - F[0][1]) ** 2) : 1;
      for (let i = 0; i < n; i++) {
        const [x, y] = spot(i), [p, q] = toOval(x, y); thick[i] = T.thick * half / g * sqrt(max(0, 1 - (p / long[0]) ** 2 - (q / long[1]) ** 2)) + .5; tie[i] = side || spotted ? 1.7 - 1.1 * smooth(clamp(loose[i])) : 1 - .3 * (clamp(loose[i]) * 2 - 1) * (heavy ? 1 : 0);
        /* A line where two halves meet hands on little: each half swings by itself and knocks on the other. */
        if (F) { const dx = F[1][0] - F[0][0], dy = F[1][1] - F[0][1], t = clamp(((x - F[0][0]) * dx + (y - F[0][1]) * dy) / fl), off = Math.hypot(x - F[0][0] - dx * t, y - F[0][1] - dy * t) / g; joined[i] = 1 - .85 * exp(-off * off / 1.2); seam[i] = exp(-off * off / 9); }
      }
      seam1 = F ? seam : null; halves = F ? each((x, y) => Math.tanh(((x - F[0][0]) * (F[1][1] - F[0][1]) - (y - F[0][1]) * (F[1][0] - F[0][0])) / sqrt(fl) / g / 1.5)) : null; B = fleshOf({ w, h, free: Float32Array.from(free), hold: tie, thick, joined, open: true, late: Float32Array.from(loose, (v) => T.late * clamp(v, 0, 1.2)), rise: heavy ? T.rise : 0, hz: T.hz, damp: T.damp, ripple: T.ripple, firm: T.firm, most: T.far * half / g, sag: T.sag, drawn: down, pivot: inGrid(...held) });
      /* What sinks gets broader, most at its lower end; on the ground broader still, for there it can go nowhere else. From where it hangs, or to both sides. */
      across = each((x, y, i) => { const v = i % w + .5 - w / 2, o = side || spotted ? inGrid(...held)[0] : w / 2 - .5; return clamp(side || spotted ? i % w - o : v, -1.3 * wide1 / g, 1.3 * wide1 / g) * T.wide * (above ? 1 + 1.6 * exp(-1.5 * max(0, above[i])) : .35 + .65 * smooth(clamp(loose[i]))); });
      floor1 = above ? { way: turnBy([fx, fy], -lies), much: above.map((v) => smooth(clamp(v / .9))) } : null;
      /* What lies on it, a hand or a pendant, goes along as one stiff piece: about its own middle, or about the place where it hangs on something that is fixed. */
      rides = (s.rides || []).map((o) => {
        const m = o.mask && masks[o.mask], soft = max(1.6 * g, .12 * half), much = o.outline ? each((x, y) => smooth(clamp(1 - fromShape(x, y, o.outline) / soft))) : m ? even1(each((x, y) => read(m, x, y)), 1) : null; if (!much) return null; let all = 0, cx = 0, cy = 0, turns = 0;
        for (let i = 0; i < n; i++) { const x = i % w, y = floor(i / w), e = min(x, y, w - 1 - x, h - 1 - y); much[i] *= smooth(clamp(e / 4)); all += much[i]; cx += much[i] * x; cy += much[i] * y; } if (!all) return null; const hung = o.hold && inGrid(...o.hold); if (hung) [cx, cy] = hung; else { cx /= all; cy /= all; }
        for (let i = 0; i < n; i++) turns += much[i] * ((i % w - cx) ** 2 + (floor(i / w) - cy) ** 2); return { much, all, cx, cy, turns: turns || 1, hung: !!hung };
      }).filter(Boolean);
      field = new Float32Array(n * 2); high = new Float32Array(n); light = new Float32Array(n); B.free = free; spread = down[0] || down[1] ? 1 : 0;
      const cw = size[0] / MAP, ch = size[1] / MAP; for (let i = 0; i < MAP * MAP; i++) { const [x, y] = inGrid((i % MAP + .5) * cw, (floor(i / MAP) + .5) * ch); if (x > 0 && y > 0 && x < w - 1 && y < h - 1) cells.push([i, x, y]); } shown = new Float32Array(cells.length * 3);
      restart();
    }
    /* As the picture has it. */
    function restart() { was = null; waves = []; speed = [0, 0]; place1 = [0, 0, 0]; middle = [0, 0, 0]; if (B) { B.reset(); field.fill(0); high.fill(0); light.fill(0); } moved = false; }
    /* A blow sends a ring through it, from where it landed to the far end and out: a crest with a hollow before and behind it. */
    const WAVE = .62, FADE = .17;
    function ringsAt(x, y, i) { let s1 = 0, u = 0, v = 0; const R = half / g; waves.forEach((o) => { const d = Math.hypot(x - o.at[0], y - o.at[1]), go = o.t / .2 * R, q = (d - go) / (.3 * R), k = o.much * (halves ? .65 + .35 * halves[i] * o.half : 1) * smooth(clamp(o.t / .05)) * exp(-o.t / FADE) * smooth(clamp((WAVE - o.t) / .2)) * (1 - 2 * q * q) * exp(-q * q); s1 += k; u += k * o.to[0]; v += k * o.to[1]; }); return [s1, u, v]; }
    /* What comes back from the grid, made ready to be looked up. */
    function ready() {
      let far = 0, all = 0; const sum = [0, 0, 0], at = B.at, R = half / g; for (let i = 0; i < w * h; i++) { const k = window1[i]; if (!k) continue; let x = at[i * 3], y = at[i * 3 + 1], z = at[i * 3 + 2]; if (waves.length) { const [a, b, c] = ringsAt(i % w, floor(i / w), i); z += a; x += b; y += c; } field[i * 2] = x * k; field[i * 2 + 1] = y * k; high[i] = z * k; far = max(far, abs(x), abs(y), abs(z)); if (part[i]) { all++; sum[0] += field[i * 2]; sum[1] += field[i * 2 + 1]; sum[2] += high[i]; } }
      /* The two halves part in the body, but what is drawn over the fold, a neckline or a hem, has no kink there. */
      if (seam1 && far) { const o = even2(field); for (let i = 0; i < w * h; i++) if (seam1[i] > .02) for (let a = 0; a < 2; a++) field[i * 2 + a] += seam1[i] * (o[i * 2 + a] - field[i * 2 + a]); }
      if (!far) { if (moved) { field.fill(0); high.fill(0); light.fill(0); } moved = false; middle = [0, 0, 0]; return; } moved = true; middle = sum.map((v) => v / max(1, all) * g);
      const sinks = spread ? Math.tanh(middle[1] / half * 2) / 2 : 0; if (sinks) for (let i = 0; i < w * h; i++) field[i * 2] += sinks * across[i] * window1[i];
      if (floor1) for (let i = 0; i < w * h; i++) { const [a, b] = floor1.way, k = (field[i * 2] * a + field[i * 2 + 1] * b) * (floor1.much[i] - 1); field[i * 2] += k * a; field[i * 2 + 1] += k * b; }
      /* Light falls from where weight does: a side that leans up is lighter, one that leans down darker, and what is deep a very little darker. What is
         pressed in draws its surroundings in, what swells pushes them out: that is the dent, the light only helps it. A small dent gets a raised rim, broad movements stay as they are. */
      const lens = T.depth * .32 * R, near = even1(high.slice(), 1), wider = even1(near.slice(), 5); for (let i = 0; i < w * h; i++) near[i] = 1.9 * near[i] - .9 * wider[i]; for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; if (!window1[i]) continue; const a = (near[i + 1] - near[i - 1]) / 2, b = (near[i + w] - near[i - w]) / 2; light[i] = .12 * near[i] / R + .4 * b; field[i * 2] -= lens * a; field[i * 2 + 1] -= lens * b; }
      rides.forEach((o) => {
        let u = 0, v = 0, t = 0; for (let i = 0; i < w * h; i++) if (o.much[i]) { u += o.much[i] * field[i * 2]; v += o.much[i] * field[i * 2 + 1]; } u = o.hung ? 0 : u / o.all; v = o.hung ? 0 : v / o.all;
        for (let i = 0; i < w * h; i++) if (o.much[i]) t += o.much[i] * ((i % w - o.cx) * (field[i * 2 + 1] - v) - (floor(i / w) - o.cy) * (field[i * 2] - u)); t /= o.turns;
        for (let i = 0; i < w * h; i++) { const k = o.much[i]; if (!k) continue; field[i * 2] += k * (u - t * (floor(i / w) - o.cy) - field[i * 2]); field[i * 2 + 1] += k * (v + t * (i % w - o.cx) - field[i * 2 + 1]); light[i] *= 1 - k; }
      });
      /* Where it falls too quickly from place to place the picture would fold over itself: near that it goes on ever more slowly. */
      let steep = 0; for (let i = 0; i < w * h - w; i++) { if (i % w === w - 1) continue; const u = field[i * 2], v = field[i * 2 + 1]; const a = field[i * 2 + 2] - u, b = field[i * 2 + 3] - v, c = field[(i + w) * 2] - u, d = field[(i + w) * 2 + 1] - v; steep = max(steep, a * a + b * b, c * c + d * d); } steep = sqrt(steep);
      if (steep > .5) { const k = (.5 + .2 * Math.tanh((steep - .5) / .2)) / steep; for (let i = 0; i < field.length; i++) field[i] *= k; }
    }
    /* A place of the picture as it is seen now, on the grid. */
    const spotOf = (p) => { const q = turnBy([p[0] - held[0] - seen[0], p[1] - held[1] - seen[1]], -seen[2]); return inGrid(q[0] + held[0], q[1] + held[1]); }, on = (p) => { const x = round(p[0]), y = round(p[1]); return x >= 0 && y >= 0 && x < w && y < h && window1[y * w + x] > .25; };

    return {
      load, restart, get there() { return !!B; }, get held() { return held || s.at; }, get moved() { return moved; }, get ripples() { return waves.length > 0; }, get half() { return half; }, get most() { return T ? T.far * half : 0; }, get flesh() { return B; }, get now() { const [x, y] = turnBy(middle, lies); return [[x, y], [middle[2], turn]]; },
      /* place: how far what carries it has come and turned; pull: which way weight pulls now. seenAt: the share of it that is drawn by the picture itself. */
      step(dt, place = [0, 0, 0], pull = drawn, seenAt = place) {
        if (!B) return; seen = seenAt; const to = [num(place[0]) / g, num(place[1]) / g, num(place[2])]; if (dt > .4) restart(); if (!was || !(dt > 0)) { was = was || to; if (!(dt > 0)) return; }
        /* The grid lies turned on the picture, so the way is turned into it. A jump from here to there between two pictures is no blow without end: its speed
           is taken up in a few steps. */
        const go = turnBy([(to[0] - was[0]) / dt, (to[1] - was[1]) / dt], -lies), cx = go[0] - speed[0], cy = go[1] - speed[1], top = T.far * half / g * T.hz * 10, much = Math.hypot(cx, cy), k1 = much > 1e-3 ? top * Math.tanh(much / top) / much : 1; speed = [speed[0] + cx * k1, speed[1] + cy * k1]; was = to;
        place1 = [place1[0] + speed[0] * T.gain * dt, place1[1] + speed[1] * T.gain * dt, to[2]]; const slept = B.rests; /* What is drawn is how much further it hangs than it was drawn; to be seen at all in a small tilt that counts for more. */
        const hangs = turnBy([num(pull[0]), num(pull[1])], -to[2] - lies); B.step(dt, place1, hangs.map((v, i) => down[i] + 1.7 * (v - down[i]))); if (slept && B.rests && !waves.length) return; waves = waves.filter((o) => { o.t += dt; return o.t < WAVE; }); turn++; ready();
      },
      /* Every place of the map asks where on the picture it comes from: looked up until it stays the same, so lines keep their distance. At the rim of the
         picture nothing is left to come in from beyond: there the way inwards runs out over a band that is several times as wide as the way itself, so what
         was drawn is drawn out a little, no row of it is seen twice, and nothing from beyond is ever shown. Along the rim and outwards it moves as it likes. */
      write(map) {
        const cw = size[0] / MAP, ch = size[1] / MAP, co = cos(lies), si = sin(lies), most = [0, 0, 0, 0], band = 3.2;
        for (let c = 0; c < cells.length; c++) {
          const [, x, y] = cells[c]; let u = 0, v = 0, z = 0;
          for (let k = 0; k < 6; k++) {
            const qx = clamp(x - u, 0, w - 1.001), qy = clamp(y - v, 0, h - 1.001), a = floor(qx), b = floor(qy), r = qx - a, s1 = qy - b, j = b * w + a, l = j + w, k0 = (1 - r) * (1 - s1), k1 = r * (1 - s1), k2 = (1 - r) * s1, k3 = r * s1;
            const u1 = field[j * 2] * k0 + field[j * 2 + 2] * k1 + field[l * 2] * k2 + field[l * 2 + 2] * k3, v1 = field[j * 2 + 1] * k0 + field[j * 2 + 3] * k1 + field[l * 2 + 1] * k2 + field[l * 2 + 3] * k3, off = abs(u1 - u) + abs(v1 - v); u = u1; v = v1; z = light[j] * k0 + light[j + 1] * k1 + light[l] * k2 + light[l + 1] * k3; if (off < .004) break;
          }
          const a = shown[c * 3] = (u * co - v * si) * g, b = shown[c * 3 + 1] = (u * si + v * co) * g; shown[c * 3 + 2] = z; most[0] = max(most[0], a); most[1] = max(most[1], -a); most[2] = max(most[2], b); most[3] = max(most[3], -b);
        }
        const short = (v, x, long, cell, a) => { const way = most[v > 0 ? a : a + 1], free1 = max(0, (v > 0 ? x : long - x) - cell * .75); return free1 < way * band ? v * smooth(free1 / way / band) : v; };
        for (let c = 0; c < cells.length; c++) { const i = cells[c][0], u = shown[c * 3], v = shown[c * 3 + 1], z = shown[c * 3 + 2]; if (!u && !v && !z) continue; map.data[i * 2] += short(u, (i % MAP + .5) * cw, size[0], cw, 0); map.data[i * 2 + 1] += short(v, (floor(i / MAP) + .5) * ch, size[1], ch, 2); map.deep.data[i] += z * T.depth; }
      },
      /* size in dots, or share: of half the width of the part. Gives whether it landed on it. */
      hit({ at, to = [0, 0, -1], size: wide, share = .45, hard = 1 }) { if (!B) return false; const p = spotOf(at); if (!on(p)) return false; const [x, y] = turnBy(to, -seen[2] - lies); B.hit({ at: p, to: [x, y, num(to[2])], size: (num(wide) || share * half) / g, hard: num(hard, 1) }); const l = max(1, Math.hypot(x, y, num(to[2]))); waves.push({ at: p, t: 0, half: halves ? halves[round(p[1]) * w + round(p[0])] : 0, to: [x / l * .5, y / l * .5], much: T.wave * T.far * half / g * num(hard, 1) }); if (waves.length > 8) waves.shift(); return true; },
      /* A hand. to: how far it has gone since it came, in dots, the third towards us; with `most` in shares of the most this part moves. */
      press({ at, size: wide, share = .45, beside = [0, 0], most = false }) {
        if (!B) return null; const from = spotOf(at); if (!on(from)) return null; const beside1 = turnBy(beside, -seen[2] - lies), p = [from[0] + beside1[0] * half / g, from[1] + beside1[1] * half / g], hand = B.press({ at: p, size: (num(wide) || share * half) / g }), k1 = most ? T.far * half / g : 1 / g; 
        return { to(v) { const [x, y] = turnBy([num(v[0]), num(v[1])], -seen[2] - lies); hand.to([x * k1, y * k1, num(v[2]) * k1]); }, free: hand.free };
      }
    };
  }
