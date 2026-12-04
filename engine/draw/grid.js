// grid-bounce look: a glowing square carves a corridor through a board of tiles. Every wall it hits
// lights up in the colour of its note (low notes warm, high notes cool) and sends a ripple through
// the tiles. At the end the camera pulls back and the whole tune is drawn on the board.
import { gridPos, camAt, lastAt } from '../shared/motion.js';
import { RNG } from '../shared/rng.js';
import { PALETTES, ramp, rgbStr, lighten, overlays, makeDither, roundRect, backOut } from './common.js';

function hull8(a, b, r) { // convex hull of the square (half-size r) at a and at b
  const pts = [];
  for (const p of [a, b]) for (const [dx, dy] of [[-r, -r], [r, -r], [r, r], [-r, r]]) pts.push([p.x + dx, p.y + dy]);
  pts.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  const cross = (o, p, q) => (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0]);
  const lo = [], up = [];
  for (const p of pts) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (let i = pts.length - 1; i >= 0; i--) { const p = pts[i]; while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
  up.pop(); lo.pop();
  return lo.concat(up);
}

export function create(plan, ctx) {
  const P = PALETTES[plan.palette] || PALETTES.plum;
  const { W, H, board: B, ball: S, pad } = plan;
  const cell = B.cell, wide = W > H;
  const r = S / 2 + pad;
  const hits = plan.hits;
  const hitCol = hits.map((h) => ramp(P.notes, h.u));
  const path = plan.path;
  const segs = [];
  for (let s = 0; s < path.length - 1; s++) {
    const a = path[s], b = path[s + 1], col = hitCol[Math.max(0, s - 1)];
    segs.push({ a, b, col, poly: hull8(a, b, r), x0: Math.min(a.x, b.x) - r, x1: Math.max(a.x, b.x) + r, y0: Math.min(a.y, b.y) - r, y1: Math.max(a.y, b.y) + r });
  }
  const walls = plan.walls.map((w) => ({ ...w, t: hits[w.i].t, col: hitCol[w.i] }));
  const tLast = hits[hits.length - 1].t, GH = plan.ghost ?? 0.42;

  // a tile, drawn at 2x and scaled into the world by the pattern transform
  const tc = document.createElement('canvas'); tc.width = tc.height = cell * 2; const tx = tc.getContext('2d');
  tx.fillStyle = P.gap; tx.fillRect(0, 0, cell * 2, cell * 2);
  const g = 2.2 * 2, rr = 6 * 2;
  tx.fillStyle = P.tile; roundRect(tx, g, g, cell * 2 - 2 * g, cell * 2 - 2 * g, rr); tx.fill();
  tx.fillStyle = P.tileHi; roundRect(tx, g, g, cell * 2 - 2 * g, 5, 3); tx.fill();
  const tilePat = ctx.createPattern(tc, 'repeat'); tilePat.setTransform(new DOMMatrix().scale(0.5));

  // sparks per hit, seeded by the hit index
  const sparks = hits.map((h, i) => {
    const R = RNG(`spark:${plan.seed}:${i}`), out = [];
    const axes = h.axis === 'xy' ? ['x', 'y'] : [h.axis];
    for (const ax of axes) {
      const side = ax === 'x' ? h.dir.x : h.dir.y;
      const cx = ax === 'x' ? h.x + side * S / 2 : h.x, cy = ax === 'y' ? h.y + side * S / 2 : h.y;
      const base = ax === 'x' ? (side > 0 ? Math.PI : 0) : (side > 0 ? -Math.PI / 2 : Math.PI / 2);
      for (let k = 0; k < (h.stop ? 16 : 11); k++) out.push({ x: cx, y: cy, a: base + R.range(-1.25, 1.25), v: R.range(140, 470), s: R.range(2.2, 5.2), life: R.range(0.32, 0.62) });
    }
    return out;
  });

  const view = (cam) => ({ x0: cam.x - W / (2 * cam.z), x1: cam.x + W / (2 * cam.z), y0: cam.y - H / (2 * cam.z), y1: cam.y + H / (2 * cam.z) });
  const camera = (t) => {
    const c = camAt(plan, t), k = lastAt(hits, t);
    if (k >= 0) { const tau = t - hits[k].t; c.z *= 1 + 0.014 * Math.exp(-tau / 0.09); }
    return c;
  };

  function frame(t) {
    const cam = camera(t), V = view(cam);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.shadowBlur = 0; ctx.shadowColor = 'transparent';
    ctx.fillStyle = P.void; ctx.fillRect(0, 0, W, H);
    ctx.setTransform(cam.z, 0, 0, cam.z, W / 2 - cam.x * cam.z, H / 2 - cam.y * cam.z);

    // board + tiles
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; roundRect(ctx, B.x0 - 6, B.y0 + 10, B.x1 - B.x0 + 12, B.y1 - B.y0 + 10, 26); ctx.fill();
    ctx.fillStyle = tilePat; roundRect(ctx, B.x0, B.y0, B.x1 - B.x0, B.y1 - B.y0, 20); ctx.fill();

    // ripples through the tiles from recent hits
    const k = lastAt(hits, t);
    ctx.globalCompositeOperation = 'lighter';
    for (let i = Math.max(0, k - 4); i <= k; i++) {
      const h = hits[i], tau = t - h.t, life = h.stop ? 1.2 : 0.75; if (tau < 0 || tau > life) continue;
      const rho = 24 + (h.stop ? 900 : 640) * tau, band = 64, amp = (h.stop ? 0.55 : 0.4) * (1 - tau / life) ** 2;
      const gx0 = Math.max(Math.floor((Math.max(V.x0, h.x - rho - band) - B.x0) / cell), 0), gx1 = Math.min(Math.floor((Math.min(V.x1, h.x + rho + band) - B.x0) / cell), Math.floor((B.x1 - B.x0) / cell) - 1);
      const gy0 = Math.max(Math.floor((Math.max(V.y0, h.y - rho - band) - B.y0) / cell), 0), gy1 = Math.min(Math.floor((Math.min(V.y1, h.y + rho + band) - B.y0) / cell), Math.floor((B.y1 - B.y0) / cell) - 1);
      const col = hitCol[i];
      for (let gy = gy0; gy <= gy1; gy++) for (let gx = gx0; gx <= gx1; gx++) {
        const cx = B.x0 + (gx + 0.5) * cell, cy = B.y0 + (gy + 0.5) * cell, d = Math.hypot(cx - h.x, cy - h.y), e = 1 - Math.abs(d - rho) / band;
        if (e <= 0) continue;
        ctx.fillStyle = rgbStr(col, amp * e * e);
        ctx.fillRect(B.x0 + gx * cell + 2.2, B.y0 + gy * cell + 2.2, cell - 4.4, cell - 4.4);
      }
    }
    // a soft light that travels with the square
    const pos = gridPos(plan, t);
    { const g = ctx.createRadialGradient(pos.x, pos.y, 10, pos.x, pos.y, 300); g.addColorStop(0, 'rgba(255,240,230,0.11)'); g.addColorStop(1, 'rgba(255,240,230,0)'); ctx.fillStyle = g; ctx.fillRect(pos.x - 300, pos.y - 300, 600, 600); }
    ctx.globalCompositeOperation = 'source-over';

    // the carved corridor (everything the square has passed through)
    const nSeg = pos.seg < 0 ? 0 : Math.min(segs.length, pos.seg + 1);
    const shapes = [];
    for (let s = 0; s < nSeg; s++) {
      const sg = segs[s];
      if (s === pos.seg) { const b = { x: pos.x, y: pos.y }; shapes.push({ poly: hull8(sg.a, b, r), col: sg.col }); continue; }
      if (sg.x1 < V.x0 - 20 || sg.x0 > V.x1 + 20 || sg.y1 < V.y0 - 20 || sg.y0 > V.y1 + 20) continue;
      shapes.push({ poly: sg.poly, col: sg.col });
    }
    if (pos.seg >= segs.length) {} // stopped
    ctx.lineJoin = 'round';
    for (const sh of shapes) { ctx.strokeStyle = rgbStr(sh.col, 0.85); ctx.lineWidth = 6; tracePoly(ctx, sh.poly); ctx.stroke(); }
    ctx.fillStyle = P.floor; ctx.beginPath();
    for (const sh of shapes) addPoly(ctx, sh.poly);
    ctx.fill('nonzero');

    // the path as a thin line: bright near the square, faint further back (this is what the reveal shows)
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (let s = 0; s < nSeg; s++) {
      const sg = segs[s], a = sg.a, b = s === pos.seg ? pos : sg.b;
      if (sg.x1 < V.x0 || sg.x0 > V.x1 || sg.y1 < V.y0 || sg.y0 > V.y1) continue;
      const age = t - (path[s + 1] ? Math.min(t, path[s + 1].t) : t);
      const al = 0.28 + 0.62 * Math.exp(-age / 1.6);
      ctx.strokeStyle = rgbStr(lighten(sg.col, 0.15), al); ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }

    // walls: a faint ghost just before the hit, a flash on the hit, then a steady glow
    for (const w of walls) {
      const tau = t - w.t; if (tau < -GH) continue;
      if (w.x1 < V.x0 - 40 || w.x0 > V.x1 + 40 || w.y1 < V.y0 - 40 || w.y0 > V.y1 + 40) continue;
      const cx = (w.x0 + w.x1) / 2, cy = (w.y0 + w.y1) / 2, ww = w.x1 - w.x0, hh = w.y1 - w.y0;
      ctx.save(); ctx.translate(cx, cy);
      if (tau < 0) {
        const a = 0.42 * (1 + tau / GH);
        ctx.fillStyle = rgbStr(w.col, a); roundRect(ctx, -ww / 2, -hh / 2, ww, hh, Math.min(ww, hh) / 2); ctx.fill();
      } else {
        const f = Math.exp(-tau / 0.13), grow = 1 + 0.4 * f;
        const sx = w.axis === 'x' ? 1 + 0.25 * f : grow, sy = w.axis === 'y' ? 1 + 0.25 * f : grow;
        ctx.scale(sx, sy);
        ctx.shadowColor = rgbStr(w.col, 0.9 * P.glow); ctx.shadowBlur = 10 + 34 * f;
        ctx.fillStyle = rgbStr(lighten(w.col, 0.15 + 0.7 * f), 1); roundRect(ctx, -ww / 2, -hh / 2, ww, hh, Math.min(ww, hh) / 2); ctx.fill();
        ctx.shadowBlur = 0; ctx.shadowColor = 'transparent';
      }
      ctx.restore();
    }

    // sparks
    ctx.globalCompositeOperation = 'lighter';
    for (let i = Math.max(0, k - 3); i <= k; i++) {
      const tau = t - hits[i].t; if (tau < 0) continue;
      for (const sp of sparks[i]) {
        if (tau > sp.life) continue;
        const d = sp.v * (1 - Math.exp(-5 * tau)) / 5, u = tau / sp.life;
        const x = sp.x + Math.cos(sp.a) * d, y = sp.y + Math.sin(sp.a) * d, s = sp.s * (1 - u);
        ctx.fillStyle = rgbStr(lighten(hitCol[i], 0.35 + 0.4 * (1 - u)), 1 - u * u);
        ctx.fillRect(x - s / 2, y - s / 2, s, s);
      }
    }
    ctx.globalCompositeOperation = 'source-over';

    // the square: trail, glow, squash on impact
    const segCol = pos.seg >= 0 && pos.seg < segs.length ? segs[pos.seg].col : hitCol[Math.max(0, Math.min(hits.length - 1, k))];
    for (let j = 6; j >= 1; j--) {
      const q = gridPos(plan, t - j * 0.02); if (t - j * 0.02 < path[0].t) continue;
      const s = S * (1 - 0.06 * j), a = 0.22 * (1 - j / 7);
      ctx.fillStyle = rgbStr(lighten(segCol, 0.3), a); roundRect(ctx, q.x - s / 2, q.y - s / 2, s, s, 6); ctx.fill();
    }
    let sx = 1, sy = 1, ox = 0, oy = 0;
    if (k >= 0) {
      const h = hits[k], tau = t - h.t;
      if (tau < 0.14) {
        const q = 0.26 * Math.exp(-tau / 0.035);
        if (h.axis.includes('x')) { sx = 1 - q; sy = 1 + 0.45 * q; ox = h.dir.x * S / 2 * q; }
        if (h.axis.includes('y')) { sy = Math.min(sy, 1 - q); sx = h.axis === 'y' ? 1 + 0.45 * q : sx; oy = h.dir.y * S / 2 * q; }
      }
    }
    const pop = t < 0.12 ? 0 : t < 0.5 ? backOut((t - 0.12) / 0.38) : 1;
    const breathe = t < path[0].t ? 1 + 0.05 * Math.sin(t * 9) : 1;
    ctx.save(); ctx.translate(pos.x + ox, pos.y + oy); ctx.scale(sx * pop * breathe, sy * pop * breathe);
    ctx.shadowColor = rgbStr(segCol, 0.95 * P.glow); ctx.shadowBlur = 26;
    ctx.fillStyle = P.ball; roundRect(ctx, -S / 2, -S / 2, S, S, 7); ctx.fill();
    ctx.shadowBlur = 0; ctx.shadowColor = 'transparent';
    ctx.fillStyle = rgbStr(lighten(segCol, 0.55), 0.55); roundRect(ctx, -S / 2 + 6, -S / 2 + 6, S - 12, S - 12, 4); ctx.fill();
    ctx.restore();
    // a ring when the square stops on the last note
    if (t > tLast) { const tau = t - tLast; if (tau < 1.4) { ctx.strokeStyle = rgbStr(lighten(segCol, 0.4), 0.7 * (1 - tau / 1.4)); ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(pos.x, pos.y, S * 0.7 + 260 * tau, 0, Math.PI * 2); ctx.stroke(); } }

    // screen space: the text (no dither here: the board is flat colour, and a screen-fixed noise layer over a moving camera costs a lot of bitrate)
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    return overlays(ctx, plan, t, P, tLast);
  }

  function probe(t) {
    const cam = camera(t), p = gridPos(plan, t);
    return { x: p.x, y: p.y, seg: p.seg, sx: (p.x - cam.x) * cam.z + W / 2, sy: (p.y - cam.y) * cam.z + H / 2, size: S * cam.z };
  }
  const scratch = document.createElement('canvas'); scratch.width = W; scratch.height = H; const sctx = scratch.getContext('2d');
  function textBoxes(t) { return overlays(sctx, plan, t, P, tLast); }
  return { frame, probe, textBoxes };
}

function tracePoly(ctx, poly) { ctx.beginPath(); addPoly(ctx, poly); }
function addPoly(ctx, poly) { ctx.moveTo(poly[0][0], poly[0][1]); for (let i = 1; i < poly.length; i++) ctx.lineTo(poly[i][0], poly[i][1]); ctx.closePath(); }

