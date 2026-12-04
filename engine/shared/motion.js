// Where things are at time t. Shared by the planner (Node), the checker and the renderer (browser),
// so the frames, the timing check and the plan can never disagree.

// Binary search: last index k with arr[k][key] <= t (or -1).
export function lastAt(arr, t, key = 't') {
  let lo = 0, hi = arr.length - 1, k = -1;
  while (lo <= hi) { const m = (lo + hi) >> 1; if (arr[m][key] <= t) { k = m; lo = m + 1; } else hi = m - 1; }
  return k;
}

// grid-bounce: plan.path = [{ t, x, y }] = launch point, then one vertex per hit. Straight lines,
// constant speed between vertices. Returns { x, y, seg } (seg = index of the segment being travelled, -1 before launch).
export function gridPos(plan, t) {
  const p = plan.path;
  if (t <= p[0].t) return { x: p[0].x, y: p[0].y, seg: -1 };
  const k = lastAt(p, t);
  if (k >= p.length - 1) { const e = p[p.length - 1]; return { x: e.x, y: e.y, seg: p.length - 1 }; }
  const a = p[k], b = p[k + 1], u = (t - a.t) / (b.t - a.t);
  return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, seg: k };
}

// neon-stairs: plan.hops = [{ t0, t1, x0, y0, x1, y1, vy0, g, cat }]. x moves at a constant speed,
// y is a parabola (y grows downward), landing exactly on (x1, y1) at t1.
export function hopPos(h, t) {
  const tau = Math.max(0, Math.min(h.t1 - h.t0, t - h.t0)), u = tau / (h.t1 - h.t0);
  return { x: h.x0 + (h.x1 - h.x0) * u, y: h.y0 + h.vy0 * tau + 0.5 * h.g * tau * tau, vy: h.vy0 + h.g * tau, u };
}

// Which hop a cat is on at time t (or where it sits). Returns { x, y, vy, hop, phase: 'wait'|'fly'|'sit' }.
export function catPos(plan, cat, t) {
  const hops = cat.hops.map((i) => plan.hops[i]);
  if (!hops.length || t < hops[0].t0) return { x: cat.wait.x, y: cat.wait.y, vy: 0, hop: -1, phase: 'wait' };
  for (let k = 0; k < hops.length; k++) {
    const h = hops[k];
    if (t < h.t1) return { ...hopPos(h, t), hop: cat.hops[k], phase: 'fly' };
    const next = hops[k + 1];
    if (next && t < next.t0) return { x: h.x1, y: h.y1, vy: 0, hop: cat.hops[k], phase: 'sit' };
  }
  const last = hops[hops.length - 1];
  return { x: last.x1, y: last.y1, vy: 0, hop: cat.hops[cat.hops.length - 1], phase: 'sit' };
}

// Camera samples are stored per frame; interpolate between them.
export function camAt(plan, t) {
  const c = plan.camera, f = Math.max(0, Math.min(c.x.length - 1, t * plan.fps)), i = Math.floor(f), j = Math.min(c.x.length - 1, i + 1), u = f - i;
  return { x: c.x[i] + (c.x[j] - c.x[i]) * u, y: c.y[i] + (c.y[j] - c.y[i]) * u, z: c.z[i] + (c.z[j] - c.z[i]) * u };
}

export const ease = {
  inOut: (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2),
  out: (u) => 1 - Math.pow(1 - u, 3),
  in: (u) => u * u * u,
  back: (u) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2); },
};
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
