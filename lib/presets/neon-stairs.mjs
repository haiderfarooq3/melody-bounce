// neon-stairs planner: cats hop down a glowing staircase and land on every note.
// The music decides the geometry: each hop takes exactly the time between two notes at one constant
// sideways speed, so a long note makes a wide step and a quick note a short one. Lower notes make
// deeper drops. Each landing spot is where the cat is when its note sounds; the step edge (riser) is
// placed where the cat is still above the step it left, and quick or low hops stay on the same step.
// The tune is split into phrases; at the end of each phrase the cat lands next to the next cat, who
// takes over on the same beat (a relay), and the cats that finished stay sitting on their steps.
import { RNG } from '../../engine/shared/rng.js';

export function planStairs({ hits, W, H, fps, seed, opts = {} }) {
  const wide = W > H;
  const rng = RNG(`stairs:${seed}`);
  const catH = opts.catSize ?? 140;               // a sitting cat is about this tall (world px)
  const footHalf = catH * 0.22, bodyHalf = catH * 0.34, margin = 8;
  const N = hits.length;
  if (N < 2) throw new Error('neon-stairs needs at least 2 notes');
  const T = hits.map((h) => h.t), P = hits.map((h) => h.midi);
  const gaps = T.slice(1).map((t, i) => t - T[i]);
  const sorted = [...gaps].sort((a, b) => a - b), med = sorted[Math.floor(sorted.length / 2)], minGap = sorted[0];
  // a typical note makes a step about 1.2 cats wide; quick notes too short for a step stay on the same step
  const vx = opts.speed ?? Math.max(150, Math.min(560, (catH * 1.2) / med));
  // steep enough to fill a tall frame; lower notes drop further
  const D0 = catH * (opts.steep ?? 1.45), D1 = catH * 0.1, Dmin = catH * 0.6, Dmax = catH * 2.6;
  const apex = (g) => Math.max(catH * 0.45, Math.min(catH * 2.4, catH * (0.35 + 1.5 * g)));

  // phrases: break after a long note; long tunes get longer phrases, so there are about 4-9 cats
  const minPh = opts.minPhrase ?? Math.max(8, Math.round(N / 9)), maxPh = opts.maxPhrase ?? Math.max(18, Math.round(N / 5));
  const ends = [];
  let since = 0;
  for (let i = 0; i < N - 1; i++) {
    since++;
    const long = gaps[i] >= 1.45 * med, nextLong = i + 1 < N - 1 && gaps[i + 1] >= 1.45 * med;
    if ((since >= minPh && long && !(nextLong && since < maxPh)) || since >= maxPh) { if (N - 1 - i >= 6) { ends.push(i); since = 0; } }
  }
  const isRelay = new Set(ends);

  // walk the notes and build hops, treads and risers
  const handOff = catH * 0.95;
  const launchDur = opts.launch ?? Math.min(0.9, Math.max(0.5, (T[0] - 0.4) * 0.55));
  const hops = [];
  const landings = []; // { i, t, x, y, tread }
  const treads = [];   // { x0, x1, y, t, notes: [i..] }
  // start platform: the first cat sits here and hops onto the first landing on the first note
  let X = 0, Y = 0;
  const firstG = launchDur, A0 = apex(firstG), h0 = catH * 0.5;
  const sx = -vx * firstG, sy = -h0;
  treads.push({ x0: sx - catH * 1.6, x1: null, y: sy, t: 0, notes: [], start: true });
  const gOf = (A, h, g) => 2 * Math.pow(Math.sqrt(A) + Math.sqrt(A + h), 2) / (g * g);
  {
    const g = gOf(A0, h0, firstG), vy0 = -Math.sqrt(2 * g * A0);
    const tauC = 2 * Math.sqrt(2 * A0 / g), maxR = sx + vx * tauC - bodyHalf - margin, minR = sx + footHalf + margin;
    const R = Math.max(minR, Math.min(maxR, X - footHalf - margin, sx + 0.62 * (X - sx)));
    treads[0].x1 = R;
    treads.push({ x0: R, x1: null, y: Y, t: T[0], notes: [0] });
    hops.push({ t0: T[0] - firstG, t1: T[0], x0: sx, y0: sy, x1: X, y1: Y, vy0, g, apex: A0, from: -1, to: 0 });
  }
  landings.push({ i: 0, t: T[0], x: X, y: Y, tread: 1 });
  for (let i = 0; i < N - 1; i++) {
    const g = gaps[i];
    const x0 = X + (isRelay.has(i) ? handOff : 0), y0 = Y;
    const x1 = x0 + vx * g;
    let h = Math.max(Dmin, Math.min(Dmax, D0 + D1 * (P[i] - P[i + 1])));
    let A = apex(g);
    let grav = gOf(A, h, g), tauC = 2 * Math.sqrt(2 * A / grav);
    let minR = x0 + footHalf + margin, maxR = Math.min(x1 - footHalf - margin, x0 + vx * tauC - bodyHalf - margin);
    let R = null;
    if (maxR - minR >= 2) R = Math.max(minR, Math.min(maxR, x0 + 0.6 * (x1 - x0)));
    else { h = 0; grav = gOf(A, 0, g); }
    const vy0 = -Math.sqrt(2 * grav * A);
    hops.push({ t0: T[i], t1: T[i + 1], x0, y0, x1, y1: y0 + h, vy0, g: grav, apex: A, from: i, to: i + 1, relay: isRelay.has(i) });
    if (R !== null) { treads[treads.length - 1].x1 = R; treads.push({ x0: R, x1: null, y: y0 + h, t: T[i + 1], notes: [i + 1] }); }
    else treads[treads.length - 1].notes.push(i + 1);
    X = x1; Y = y0 + h;
    landings.push({ i: i + 1, t: T[i + 1], x: X, y: Y, tread: treads.length - 1 });
  }
  // the last step is a wide stage where the last cat stays
  treads[treads.length - 1].x1 = X + catH * 2.4;
  treads[treads.length - 1].final = true;

  // cats: one per phrase
  const LOOKS = ['ginger', 'tuxedo', 'snow', 'calico', 'smoke', 'midnight', 'cream', 'tabby'];
  const first = rng.int(0, LOOKS.length - 1);
  const cats = [];
  let cur = { id: 0, look: LOOKS[first], hops: [0], wait: { x: hops[0].x0, y: hops[0].y0 }, appear: 0 };
  hops[0].cat = 0;
  for (let i = 0; i < N - 1; i++) {
    const hp = hops[i + 1];
    if (isRelay.has(i)) {
      cats.push(cur);
      const id = cur.id + 1;
      cur = { id, look: LOOKS[(first + id * 3) % LOOKS.length], hops: [], wait: { x: hp.x0, y: hp.y0 }, appear: Math.max(0, T[i] - 1.6) };
    }
    hp.cat = cur.id; cur.hops.push(i + 1);
  }
  cats.push(cur);
  // where each cat sits at the end of its run (for drawing the ones that finished)
  for (const c of cats) { const last = hops[c.hops[c.hops.length - 1]]; c.rest = { x: last.x1, y: last.y1, t: last.t1 }; }

  return { catSize: catH, speed: vx, hops, treads, landings, cats, relays: ends, footHalf, stats: { phrases: cats.length, steps: treads.length } };
}

// Camera: follows whichever cat is hopping, with room ahead, then settles on the last cat.
export function cameraStairs(plan, { W, H, fps, frames, catPos }) {
  const wide = W > H;
  const z0 = plan.zoom ?? (wide ? 0.8 : 0.9);
  const active = (t) => {
    for (const c of plan.cats) { const h0 = plan.hops[c.hops[0]], h1 = plan.hops[c.hops[c.hops.length - 1]]; if (t <= h1.t1 + 1e-6 && (c.id === 0 || t >= h0.t0)) return c; }
    return plan.cats[plan.cats.length - 1];
  };
  const raw = [];
  for (let f = 0; f < frames; f++) {
    const t = f / fps; let sx = 0, sy = 0, n = 0;
    for (let d = -0.35; d <= 0.75001; d += 1 / 30) { const c = active(t + d), p = catPos(plan, c, t + d); sx += p.x; sy += p.y; n++; }
    raw.push({ x: sx / n, y: sy / n });
  }
  const sig = Math.round(fps * 0.3), Kn = [];
  for (let i = -3 * sig; i <= 3 * sig; i++) Kn.push(Math.exp(-(i * i) / (2 * sig * sig)));
  const cam = { x: [], y: [], z: [] };
  const tEnd = plan.landings[plan.landings.length - 1].t;
  // the ending pulls back a little and settles on the last cat, with the stairs it came down above it
  const last = plan.cats[plan.cats.length - 1].rest;
  const zEnd = z0 * (wide ? 0.82 : 0.78);
  const ex = last.x - (wide ? 0.12 : 0.14) * W / zEnd, ey = last.y - (wide ? 0.08 : 0.1) * H / zEnd;
  for (let f = 0; f < frames; f++) {
    let x = 0, y = 0, ws = 0;
    Kn.forEach((w, j) => { const g = Math.max(0, Math.min(frames - 1, f + j - 3 * sig)); x += raw[g].x * w; y += raw[g].y * w; ws += w; });
    x /= ws; y /= ws;
    const t = f / fps;
    let z = z0 * (1 + 0.12 * Math.max(0, 1 - t / 1.5) ** 2);
    // the cat sits left of centre and above it, so the steps ahead and below are in view
    x += (wide ? 0.12 : 0.1) * W / z; y += (wide ? 0.08 : 0.1) * H / z;
    if (t > tEnd + 0.35) { const u = Math.min(1, (t - tEnd - 0.35) / 1.7), e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; z = z + (zEnd - z) * e; x = x + (ex - x) * e; y = y + (ey - y) * e; }
    cam.x.push(+x.toFixed(3)); cam.y.push(+y.toFixed(3)); cam.z.push(+z.toFixed(5));
  }
  return cam;
}
