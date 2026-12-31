  /* ---- Springs: the solver, and nothing else ----
     Based on: the damped harmonic oscillator held at a moving base ("second-order dynamics"; D. Holden, Spring Roll Call), with semi-implicit Euler in small
     fixed steps (G. Fiedler, Fix Your Timestep; Macklin and others, Small Steps in Physics Simulation, 2019).
     A mass on a damped spring that is held by something that moves. It stays behind when that starts, goes too far when it stops, and comes to rest.
     It knows no pictures: numbers in, numbers out, so it serves a pigtail, a chest or a jaw alike.

       const s = springOf({ hz: 2, damp: .3 });
       const [x, y] = s.step(dt, [goalX, goalY], [pullX, pullY]);      // how far it is from its goal now, in the units of the goal

     hz: how often it swings in a second; damp: 0 swings for ever, 1 comes to rest without a swing. After 3 / (6.3 * hz * damp) seconds a twentieth is left.
     pull: where it would rest, counted from the goal (weight, a breath). heavy, over: above its rest it is softer and below it stiffer, by the share
     heavy, whole at the distance over: so it goes round over the top and turns quickly at the bottom, as a thing with weight does.
     s.rests is true when it stands still; then it gives exactly its pull. s.reset() puts it at its goal at the next step. */
  const STEP = 1 / 240;
  function springOf({ hz, damp, heavy = 0, over = 1 }) {
    const w = 2 * PI * hz, k = w * w, d = 2 * damp * w; let at = null, v = [0, 0], was = null, left = 0, rests = true;
    const still = (goal, pull) => { was = [goal[0] + pull[0], goal[1] + pull[1]]; at = was.slice(); v = [0, 0]; left = 0; rests = true; return pull.slice(); };
    return {
      get rests() { return rests; }, get speed() { return v; }, reset() { at = null; },
      /* Steps of one length, and between two pictures the goal moves evenly: so it is the same at 30 and at 120 pictures a second. */
      step(dt, goal, pull = [0, 0]) {
        const to = [goal[0] + pull[0], goal[1] + pull[1]], sound = to[0] - to[0] === 0 && to[1] - to[1] === 0; if (!at || !(dt > 0) || dt > .4 || !sound) return still(goal.map((n) => num(n)), pull.map((n) => num(n)));
        const go = [(to[0] - was[0]) / dt, (to[1] - was[1]) / dt], from = was, before = left; left += dt; let n = 0;
        while (left >= STEP) { left -= STEP; n++; const t = n * STEP - before; for (let i = 0; i < 2; i++) { const off = from[i] + go[i] * t - at[i], own1 = i && heavy ? 1 - heavy * clamp(off / over, -1, 1) : 1; v[i] += (k * own1 * off + d * (go[i] - v[i])) * STEP; at[i] += v[i] * STEP; } }
        was = to; rests = max(abs(at[0] - to[0]), abs(at[1] - to[1])) < .02 && max(abs(v[0]), abs(v[1]), abs(go[0]), abs(go[1])) < .2; if (rests) return still(goal, pull);
        return [0, 1].map((i) => at[i] + (v[i] - go[i]) * left - to[i] + go[i] * left + pull[i]);          // what is left of a step is carried on
      }
    };
  }
  /* A second spring that hangs on the first, softer and later: what is far from where a thing is held. Gives both: [[x, y], [x, y]], the second counted
     from the first. */
  function chainOf(how, softer = .78) {
    const one = springOf(how), two = springOf(Object.assign({}, how, { hz: how.hz * softer }));
    return { get rests() { return one.rests && two.rests; }, reset() { one.reset(); two.reset(); }, step(dt, goal, pull) { const a = one.step(dt, goal, pull), b = two.step(dt, [goal[0] + a[0], goal[1] + a[1]]); return [a, b]; } };
  }
  /* Whether things still swing so that it is seen: step(dt, their places) at every picture. Turns in radians and ways in heights of the head: the slow ways
     of a character at rest stay below `least` a second. At its far end a swing stands for a moment and is not over yet: so it counts for `lasts` longer. */
  function stirsOf(least = .16, lasts = .3) {
    let was = null, left = 0;
    return { get on() { return left > 0; }, reset() { was = null; left = 0; }, step(dt, now) { if (dt > 0) left = was && now.some((n, i) => abs(n - num(was[i])) > least * dt) ? lasts : max(0, left - dt); was = now; } };
  }
  /* Near its most it goes on ever more slowly, and never beyond. */
  const nearing = (n, most) => (most > 0 ? most * Math.tanh(n / most) : 0);
