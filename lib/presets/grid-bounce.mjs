// grid-bounce planner: a square moves at 45 degrees at one constant speed and hits a wall on every note.
// The music decides the geometry: the gap between two notes times the speed is the length of the
// corridor between two walls, and each wall is placed exactly where the square is when its note sounds.
// At every note the planner picks which way to bounce (off a side wall or off a floor/ceiling) with a
// seeded look-ahead search that keeps the square on the board, never lets it pass through a wall that is
// already there, and spreads the carved corridor over the board.
import { RNG } from '../../engine/shared/rng.js';

const SQ2 = Math.SQRT2;

export function planGrid(args) {
  // if the search gives up, try again with another internal seed, then on a slightly bigger board (still deterministic)
  const o = args.opts || {};
  for (let attempt = o.attempt || 0; ; attempt++) {
    try { return planGridOnce({ ...args, opts: { ...o, attempt } }); }
    catch (e) { if (!/no layout/.test(e.message) || attempt >= 5) throw e; }
  }
}

function planGridOnce({ hits, W, H, fps, seed, opts = {} }) {
  const wide = W > H;
  const S = opts.ball ?? 30;                       // square size (world px)
  const pad = opts.pad ?? 6;                       // corridor margin around the square
  const WT = opts.wallThick ?? 8, WL = opts.wallLen ?? S + 20;
  const cell = opts.cell ?? 30;
  const grow = 1 + 0.08 * Math.max(0, (opts.attempt || 0) - 1);
  const [cols, rows] = (opts.board || (wide ? [80, 44] : [42, 72])).map((n) => Math.round(n * grow));
  const B = { x0: 0, y0: 0, x1: cols * cell, y1: rows * cell, cell };
  const rng = RNG(opts.attempt ? `grid:${seed}:${opts.attempt}` : `grid:${seed}`);
  const N = hits.length;
  if (N < 2) throw new Error('grid-bounce needs at least 2 notes');
  const T = hits.map((h) => h.t);
  const gaps = T.slice(1).map((t, i) => t - T[i]);
  const minGap = Math.min(...gaps);
  const minSeg = opts.minSeg ?? S * 1.75;
  const v = opts.speed ?? Math.max(150, Math.min(520, minSeg / minGap)); // diagonal speed, world px/s
  const k = v / SQ2;                                // speed along each axis

  // launch: the square sits still, then moves off so that it reaches the first wall on the first note
  const launchDur = opts.launch ?? Math.min(1.0, Math.max(0.55, (T[0] - 0.4) * 0.6));
  const tLaunch = T[0] - launchDur;
  const m = S / 2 + WT + 6;                          // keep the square this far inside the board edge
  // ...and further from the edges the camera can't scroll past, so it never ends up under the title
  // at the top, the caption at the bottom or the Shorts buttons on the right
  const z0 = opts.zoom ?? (wide ? 1.15 : 1.3);
  const M = wide ? { l: m + 40, r: m + 40, t: m + 0.14 * H / z0, b: m + 0.1 * H / z0 } : { l: m + 30, r: m + 0.13 * W / z0, t: m + 0.17 * H / z0, b: m + 0.22 * H / z0 };
  const start = { x: B.x0 + (B.x1 - B.x0) * (wide ? 0.4 : 0.44), y: B.y0 + (B.y1 - B.y0) * (wide ? 0.36 : 0.38) };
  let dir = { x: 1, y: 1 };
  const P0 = { x: start.x + dir.x * k * launchDur, y: start.y + dir.y * k * launchDur };

  // spatial index of committed walls and corridor occupancy
  const walls = []; // { i, axis, x0, y0, x1, y1 }
  const segs = [];  // committed segments { i, ax, ay, bx, by }
  const OC = 10, ocW = Math.ceil((B.x1 - B.x0) / OC) + 1, ocH = Math.ceil((B.y1 - B.y0) / OC) + 1;
  const occ = new Int32Array(ocW * ocH).fill(-9);
  const markSeg = (a, b, idx) => {
    const L = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(1, Math.ceil(L / 5)), r = S / 2 + pad, changes = [];
    for (let s = 0; s <= n; s++) {
      const x = a.x + (b.x - a.x) * s / n, y = a.y + (b.y - a.y) * s / n;
      for (let gy = Math.floor((y - r) / OC); gy <= Math.floor((y + r) / OC); gy++) for (let gx = Math.floor((x - r) / OC); gx <= Math.floor((x + r) / OC); gx++) if (gx >= 0 && gy >= 0 && gx < ocW && gy < ocH && occ[gy * ocW + gx] !== idx) { changes.push([gy * ocW + gx, occ[gy * ocW + gx]]); occ[gy * ocW + gx] = idx; }
    }
    return changes;
  };
  const occAt = (x, y) => { const gx = Math.floor(x / OC), gy = Math.floor(y / OC); return gx >= 0 && gy >= 0 && gx < ocW && gy < ocH ? occ[gy * ocW + gx] : -9; };

  // geometry helpers
  const wallRects = (P, d, axis) => {
    const out = [];
    if (axis.includes('x')) { const x = P.x + d.x * S / 2; out.push({ axis: 'x', side: d.x, x0: Math.min(x, x + d.x * WT), x1: Math.max(x, x + d.x * WT), y0: P.y - WL / 2, y1: P.y + WL / 2 }); }
    if (axis.includes('y')) { const y = P.y + d.y * S / 2; out.push({ axis: 'y', side: d.y, y0: Math.min(y, y + d.y * WT), y1: Math.max(y, y + d.y * WT), x0: P.x - WL / 2, x1: P.x + WL / 2 }); }
    return out;
  };
  // does the segment a->b (the square's centre) touch rect r grown by g? (slab test)
  const segHitsRect = (a, b, r, g) => {
    let t0 = 0, t1 = 1; const dx = b.x - a.x, dy = b.y - a.y;
    for (const [p, dp, lo, hi] of [[a.x, dx, r.x0 - g, r.x1 + g], [a.y, dy, r.y0 - g, r.y1 + g]]) {
      if (Math.abs(dp) < 1e-9) { if (p <= lo || p >= hi) return false; continue; }
      let u0 = (lo - p) / dp, u1 = (hi - p) / dp; if (u0 > u1) [u0, u1] = [u1, u0];
      t0 = Math.max(t0, u0); t1 = Math.min(t1, u1); if (t0 >= t1) return false;
    }
    return true;
  };
  const inBoard = (p) => p.x >= B.x0 + M.l && p.x <= B.x1 - M.r && p.y >= B.y0 + M.t && p.y <= B.y1 - M.b;
  const rectsOverlap = (a, b, g = 0) => a.x0 < b.x1 + g && b.x0 < a.x1 + g && a.y0 < b.y1 + g && b.y0 < a.y1 + g;
  const segDistLinf = (a, b, c, d) => { // rough L-inf distance between two segments (sampled)
    let best = Infinity; const n = 12;
    for (let s = 0; s <= n; s++) { const x = a.x + (b.x - a.x) * s / n, y = a.y + (b.y - a.y) * s / n;
      for (let q = 0; q <= n; q++) { const X = c.x + (d.x - c.x) * q / n, Y = c.y + (d.y - c.y) * q / n; best = Math.min(best, Math.max(Math.abs(x - X), Math.abs(y - Y))); } }
    return best;
  };

  // the path drifts outward from the middle in a slow spiral during the song, so the reveal at the end fills the board
  const tA = T[0], tB = T[N - 1];
  const phase = rng.range(0, Math.PI * 2), turns = opts.turns ?? rng.range(1.1, 1.7), spin = rng.sign();
  const jitter = new Float64Array(N * 2).map(() => rng.range(-0.18, 0.18)); // the seed nudges every choice a little
  const target = (t) => {
    const u = Math.max(0, Math.min(1, (t - tA) / Math.max(1e-6, tB - tA))), a = phase + spin * Math.PI * 2 * turns * u, rr = 0.12 + 0.85 * Math.sqrt(u);
    return { x: (B.x0 + B.x1) / 2 + (B.x1 - B.x0) * 0.4 * rr * Math.cos(a), y: (B.y0 + B.y1) / 2 + (B.y1 - B.y0) * 0.4 * rr * Math.sin(a) };
  };
  const diag = Math.hypot(B.x1 - B.x0, B.y1 - B.y0);

  // a wall shows up GHOST seconds before its note. It may sit across a corridor the square left earlier
  // (only looks busy: small cost), but never across one the square is still using after it shows up.
  const GHOST = opts.ghost ?? 0.42;
  const segTime = (si) => [si < 0 ? tLaunch : T[si], T[si + 1]];
  const crossCost = (a, b, si, r, i) => {
    if (!segHitsRect(a, b, r, S / 2 + 1)) return 0;
    const [ta, tb] = segTime(si), tg = T[i] - GHOST;
    if (tb <= tg) return 4;
    const u0 = Math.max(0, (tg - ta) / (tb - ta)), a2 = { x: a.x + (b.x - a.x) * u0, y: a.y + (b.y - a.y) * u0 };
    return segHitsRect(a2, b, r, S / 2 + 1) ? Infinity : 4;
  };
  // cost of a wall placed at hit i (against the committed world and the look-ahead chain)
  const wallCost = (rects, i, chain) => {
    let c = 0;
    for (const r of rects) {
      if (r.x0 < B.x0 + 2 || r.x1 > B.x1 - 2 || r.y0 < B.y0 + 2 || r.y1 > B.y1 - 2) return Infinity;
      let seen = false;
      for (const s of segs) if (s.i < i - 1) { const x = crossCost({ x: s.ax, y: s.ay }, { x: s.bx, y: s.by }, s.i, r, i); if (x === Infinity) return Infinity; if (x && !seen) { c += x; seen = true; } }
      for (const w of walls) if (rectsOverlap(r, w, 10)) { c += 1.5; break; }
      for (const ch of chain) { if (ch.i < i - 1) { const x = crossCost(ch.a, ch.b, ch.i, r, i); if (x === Infinity) return Infinity; c += x; } for (const w of ch.walls) if (rectsOverlap(r, w, 10)) c += 1.5; }
    }
    return c;
  };
  // cost of travelling a->b as segment i (from hit i to hit i+1)
  const segCost = (a, b, i, chain, startWalls) => {
    if (!inBoard(b)) return Infinity;
    for (const w of walls) if (w.i !== i && segHitsRect(a, b, w, S / 2 + 0.5)) return Infinity;
    for (const ch of chain) for (const w of ch.walls) if (w.i !== i && segHitsRect(a, b, w, S / 2 + 0.5)) return Infinity;
    // overlap with older corridor
    const L = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(2, Math.ceil(L / 10)); let ov = 0;
    for (let s = 1; s <= n; s++) { const x = a.x + (b.x - a.x) * s / n, y = a.y + (b.y - a.y) * s / n; const o = occAt(x, y); if (o >= 0 && o < i - 1) ov++; }
    let c = 2.2 * (ov / n) * Math.min(2, L / 120);
    for (const ch of chain) if (ch.i < i - 1 && segDistLinf(a, b, ch.a, ch.b) < S + pad) c += 1.2;
    const tg = target(T[i + 1]); const dd = Math.hypot(b.x - tg.x, b.y - tg.y) / (0.5 * diag);
    c += 1.6 * dd * dd;
    const dEdge = Math.min(b.x - B.x0 - M.l, B.x1 - M.r - b.x, b.y - B.y0 - M.t, B.y1 - M.b - b.y) + m, E = 4 * S; // room to turn
    if (dEdge < E) c += 0.9 * (1 - dEdge / E) ** 2;
    return c;
  };

  const DEPTH = opts.depth ?? 7;
  const reflect = (d, axis) => ({ x: axis.includes('x') ? -d.x : d.x, y: axis.includes('y') ? -d.y : d.y });
  const AX = ['x', 'y'];
  const search = (i, P, d, depth, chain, relaxed) => {
    if (depth === 0 || i >= N - 1) return 0;
    let best = Infinity;
    for (const axis of AX) {
      const nd = reflect(d, axis), rects = wallRects(P, d, axis).map((r) => ({ ...r, i }));
      const wc = wallCost(rects, i, chain); if (wc === Infinity) continue;
      const Q = { x: P.x + nd.x * k * gaps[i], y: P.y + nd.y * k * gaps[i] };
      const sc = segCost(P, Q, i, chain, rects); if (sc === Infinity) continue;
      const c = wc + sc + 0.85 * search(i + 1, Q, nd, depth - 1, [...chain, { i, a: P, b: Q, walls: rects }], relaxed);
      if (c < best) best = c;
    }
    return best;
  };

  const path = [{ t: tLaunch, x: start.x, y: start.y }, { t: T[0], x: P0.x, y: P0.y }];
  segs.push({ i: -1, ax: start.x, ay: start.y, bx: P0.x, by: P0.y }); markSeg(start, P0, -1);
  const hitOut = [];
  let expansions = 0, backtracks = 0;
  const LIMIT = opts.searchLimit ?? 60000;
  // depth-first over the notes: try the cheaper bounce first, and if the look-ahead missed a trap,
  // undo and try the other one (so the planner can never paint itself into a corner)
  const solve = (i, P, dir, runAxis, run) => {
    if (i === N - 1) { // last note: the square stops dead in a corner
      const rects = wallRects(P, dir, 'xy').map((r) => ({ ...r, i }));
      if (rects.some((r) => r.x0 < B.x0 || r.x1 > B.x1 || r.y0 < B.y0 || r.y1 > B.y1)) return false;
      walls.push(...rects);
      hitOut.push({ i, t: T[i], x: P.x, y: P.y, axis: 'xy', dir: { ...dir }, stop: true });
      return true;
    }
    if (++expansions > LIMIT) throw new Error(`grid-bounce: no layout found for this tune on a ${cols}x${rows} board (seed ${seed}). Try another --seed or a bigger board.`);
    const order = rng.next() < 0.5 ? ['x', 'y'] : ['y', 'x'];
    const cands = [];
    for (const axis of order) {
      const nd = reflect(dir, axis), rects = wallRects(P, dir, axis).map((r) => ({ ...r, i }));
      const wc = wallCost(rects, i, []); if (wc === Infinity) continue;
      const Q = { x: P.x + nd.x * k * gaps[i], y: P.y + nd.y * k * gaps[i] };
      const sc = segCost(P, Q, i, [], rects); if (sc === Infinity) continue;
      let c = wc + sc + 0.85 * search(i + 1, Q, nd, DEPTH - 1, [{ i, a: P, b: Q, walls: rects }]) + jitter[i * 2 + (axis === 'x' ? 0 : 1)];
      if (axis === runAxis && run >= 5) c += 0.6; // a little variety
      cands.push({ axis, nd, rects, Q, c });
    }
    if (!cands.length || cands.every((x) => x.c === Infinity)) { // bounce straight back as a last resort
      const nd = reflect(dir, 'xy'), rects = wallRects(P, dir, 'xy').map((r) => ({ ...r, i }));
      const Q = { x: P.x + nd.x * k * gaps[i], y: P.y + nd.y * k * gaps[i] };
      if (inBoard(Q) && !rects.some((r) => r.x0 < B.x0 || r.x1 > B.x1 || r.y0 < B.y0 || r.y1 > B.y1) && !walls.some((w) => w.i !== i && segHitsRect(P, Q, w, S / 2 + 0.5))) cands.push({ axis: 'xy', nd, rects, Q, c: 1e6 });
    }
    cands.sort((a, b) => a.c - b.c);
    for (const cd of cands) {
      walls.push(...cd.rects);
      hitOut.push({ i, t: T[i], x: P.x, y: P.y, axis: cd.axis, dir: { ...dir } });
      segs.push({ i, ax: P.x, ay: P.y, bx: cd.Q.x, by: cd.Q.y });
      const changes = markSeg(P, cd.Q, i);
      path.push({ t: T[i + 1], x: cd.Q.x, y: cd.Q.y });
      if (solve(i + 1, cd.Q, cd.nd, cd.axis, cd.axis === runAxis ? run + 1 : 1)) return true;
      backtracks++;
      walls.length -= cd.rects.length; hitOut.pop(); segs.pop(); path.pop();
      for (let q = changes.length - 1; q >= 0; q--) occ[changes[q][0]] = changes[q][1];
    }
    return false;
  };
  if (!solve(0, P0, dir, '', 0)) throw new Error(`grid-bounce: no layout found for this tune (seed ${seed}). Try another --seed or a bigger board.`);
  const corners = hitOut.filter((h) => h.axis === 'xy' && !h.stop).length, forced = backtracks;

  return {
    board: B, ball: S, pad, wallThick: WT, wallLen: WL, speed: v, ghost: GHOST,
    path, walls: walls.map((w) => ({ i: w.i, axis: w.axis, side: w.side, x0: w.x0, y0: w.y0, x1: w.x1, y1: w.y1 })),
    hits: hitOut, stats: { forced, corners, speed: v, attempt: opts.attempt || 0 },
  };
}

// The camera: follows the square with a little look-ahead, never shows past the board edge while
// playing, then pulls back to show the whole carved board after the last note.
export function cameraGrid(plan, { W, H, fps, frames, gridPos }) {
  const wide = W > H, B = plan.board;
  const z0 = plan.zoom ?? (wide ? 1.15 : 1.3);
  // the ending frames the whole drawn path between the end text and the Shorts caption area
  const px = plan.path.map((p) => p.x), py = plan.path.map((p) => p.y), pad = plan.ball * 2;
  const bx0 = Math.min(...px) - pad, bx1 = Math.max(...px) + pad, by0 = Math.min(...py) - pad, by1 = Math.max(...py) + pad;
  const area = wide ? { x0: 0.05 * W, x1: 0.95 * W, y0: 0.24 * H, y1: 0.95 * H } : { x0: 0.06 * W, x1: 0.88 * W, y0: 0.215 * H, y1: 0.79 * H };
  const fit = Math.min(z0, (area.x1 - area.x0) / (bx1 - bx0), (area.y1 - area.y0) / (by1 - by0));
  const fcx = (bx0 + bx1) / 2 - ((area.x0 + area.x1) / 2 - W / 2) / fit, fcy = (by0 + by1) / 2 - ((area.y0 + area.y1) / 2 - H / 2) / fit;
  const tEnd = plan.hits[plan.hits.length - 1].t, out0 = tEnd + 0.55, out1 = out0 + 2.0;
  const raw = [];
  for (let f = 0; f < frames; f++) { // look-ahead average of the square's position
    const t = f / fps; let sx = 0, sy = 0, n = 0;
    for (let d = -0.3; d <= 0.6001; d += 1 / 30) { const p = gridPos(plan, t + d); sx += p.x; sy += p.y; n++; }
    raw.push({ x: sx / n, y: sy / n });
  }
  const sig = Math.round(fps * 0.22), Kn = [];
  for (let i = -3 * sig; i <= 3 * sig; i++) Kn.push(Math.exp(-(i * i) / (2 * sig * sig)));
  const smooth = raw.map((_, f) => { let x = 0, y = 0, wsum = 0; Kn.forEach((w, j) => { const g = Math.max(0, Math.min(frames - 1, f + j - 3 * sig)); x += raw[g].x * w; y += raw[g].y * w; wsum += w; }); return { x: x / wsum, y: y / wsum }; });
  const cam = { x: [], y: [], z: [] };
  const cx = (B.x0 + B.x1) / 2, cy = (B.y0 + B.y1) / 2;
  const easeIO = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
  for (let f = 0; f < frames; f++) {
    const t = f / fps;
    let z = z0 * (1 + 0.1 * Math.max(0, 1 - t / 1.4) ** 2);
    // keep the square a bit above the middle (the bottom of a Short is covered by the caption)
    let x = smooth[f].x, y = smooth[f].y + (wide ? 0 : 0.05 * H / z);
    const hx = W / (2 * z), hy = H / (2 * z);
    x = hx * 2 >= B.x1 - B.x0 ? cx : Math.max(B.x0 + hx, Math.min(B.x1 - hx, x));
    y = hy * 2 >= B.y1 - B.y0 ? cy : Math.max(B.y0 + hy, Math.min(B.y1 - hy, y));
    if (t > out0) { const u = easeIO(Math.min(1, (t - out0) / (out1 - out0))); z = z + (fit - z) * u; x = x + (fcx - x) * u; y = y + (fcy - y) * u; }
    cam.x.push(+x.toFixed(3)); cam.y.push(+y.toFixed(3)); cam.z.push(+z.toFixed(5));
  }
  return cam;
}


