  /* ---- A head that is drawn from several sides ----
     The strip `turn`: the whole head as frames, from one side over the front to the other. The number in the name of a key is its angle in degrees, and the
     frames between two keys lie evenly between their angles; so the head turns evenly however the frames are spread. It moves like a head: soon under
     way, slow to arrive. Lids, mouth, moods and the parts that move by themselves belong to the front, so they are seen there only.
     step(dt, side, home) → the frame to show, or -1 at the front. side: -1 all the way to the left of the picture, 1 to the right.
     home: 'back' when it is about to speak, 'now' when the voice is already there: the mouth is drawn from the front only. */
  function aroundOf(strip) {
    const graph = graphOf(strip), front = graph.key('front'), places = [[0, -1]]; let x = 0, v = 0, goal = 0;
    ['left', 'right'].forEach((s, n) => {
      let from = 0, last = front; const sign = n ? 1 : -1; Object.keys(strip.keys).filter((k) => k.startsWith(s)).map((k) => [num(parseFloat(k.slice(s.length)), 30), strip.keys[k]]).sort((a, b) => a[0] - b[0])
        .forEach(([to, f]) => { const way = graph.way(last, f); way.forEach((g, i) => { if (i) places.push([sign * (from + (to - from) * i / (way.length - 1)), g]); }); from = to; last = f; });
    });
    const ends = [min(...places.map((p) => p[0])), max(...places.map((p) => p[0]))];
    return {
      step(dt, side, home) {
        const to = clamp(side, -1, 1) * (side < 0 ? -ends[0] : ends[1]), w = 3.9 / PACE.around[home || 'go']; goal = to; if (!(dt > 0)) { x = to; v = 0; }
        for (let t = dt; t > 1e-6; t -= 1 / 240) { const h = min(t, 1 / 240); v += (w * w * (to - x) - 2 * w * v) * h; x += v * h; } if (abs(to - x) < .05 && abs(v) < .5) { x = to; v = 0; }
        return places.reduce((a, b) => (abs(b[0] - x) < abs(a[0] - x) ? b : a))[1];
      },
      /* The same side with its lids down, where that is drawn: only where a key stands, so not on the way. */
      lidded(frame, much) { const at = Object.keys(strip.lids || {}).find((k) => own(strip.keys, k) && strip.keys[k] === frame), l = at && strip.lids[at], is = (n) => Number.isInteger(n) && n >= 0 && n < strip.count; if (!plain(l) || !is(l.down)) return frame; return is(l.half) ? (much > .7 ? l.down : much > .25 ? l.half : frame) : much > .5 ? l.down : frame; },
      get angle() { return x; }, get rests() { return x === goal; }, reset() { x = v = goal = 0; }
    };
  }
