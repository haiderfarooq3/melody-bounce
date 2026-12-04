// neon-stairs look: cartoon cats hop down a glowing staircase at night, one landing per note.
// Each step lights up in its note's colour as it is built just ahead of the cat; the cat squashes,
// closes its eyes and "sings" on every landing, and a little music note floats up.
import { camAt, catPos, lastAt } from '../shared/motion.js';
import { RNG } from '../shared/rng.js';
import { PALETTES, ramp, rgbStr, lighten, overlays, makeDither, noteGlyph, backOut } from './common.js';
import { drawCat } from './cats.js';

export function create(plan, ctx) {
  const P = PALETTES[plan.palette] || PALETTES.midnight;
  const { W, H, hops, treads, cats, landings } = plan;
  const hits = plan.hits, cs = plan.catSize / 120;
  const hitCol = hits.map((h) => ramp(P.notes, h.u));
  const treadCol = treads.map((tr) => (tr.notes.length ? hitCol[tr.notes[0]] : ramp(P.notes, 0.5)));
  const tLast = hits[hits.length - 1].t;
  const R = RNG(`stairs-bg:${plan.seed}`);
  const stars = Array.from({ length: 240 }, () => ({ x: R.range(0, W + 40), y: R.range(0, H + 40), s: R.range(0.8, 2.6), f: R.range(0.6, 2.2), p: R.range(0, 6.28) }));
  const bokeh = Array.from({ length: 10 }, () => ({ x: R.range(0, W + 400), y: R.range(0, H + 400), r: R.range(70, 200), c: ramp(P.notes, R.next()), a: R.range(0.035, 0.08) }));
  const sparkles = Array.from({ length: 16 }, () => ({ x: R.range(0, W + 200), y: R.range(0, H + 200), s: R.range(5, 11), f: R.range(0.5, 1.4), p: R.range(0, 6.28) }));
  const moon = { x: W * (W > H ? 0.82 : 0.78), y: H * (W > H ? 0.24 : 0.26), r: Math.min(W, H) * 0.075 };
  const blinkSeed = cats.map((c) => RNG(`blink:${plan.seed}:${c.id}`).range(0, 3));
  // the sky is fixed on screen: bake its gradient and a light dither (against banding) into one image once
  const sky = document.createElement('canvas'); sky.width = W; sky.height = H; { const sx = sky.getContext('2d');
    const bg = sx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, P.top); bg.addColorStop(1, P.bottom);
    sx.fillStyle = bg; sx.fillRect(0, 0, W, H); sx.globalAlpha = 0.04; sx.fillStyle = sx.createPattern(makeDither(plan.seed), 'repeat'); sx.fillRect(0, 0, W, H); }
  // landing times per tread (for flashes)
  const treadHits = treads.map((tr) => tr.notes.map((i) => ({ t: hits[i].t, x: landings[i].x, i })));

  const camera = (t) => { const c = camAt(plan, t), k = lastAt(hits, t); if (k >= 0) c.z *= 1 + 0.012 * Math.exp(-(t - hits[k].t) / 0.1); return c; };
  const mod = (a, n) => ((a % n) + n) % n;

  function frame(t) {
    const cam = camera(t);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.shadowBlur = 0; ctx.shadowColor = 'transparent';
    ctx.drawImage(sky, 0, 0);
    // far layers (parallax)
    ctx.globalCompositeOperation = 'lighter';
    for (const b of bokeh) {
      const x = mod(b.x - cam.x * 0.1, W + 400) - 200, y = mod(b.y - cam.y * 0.1, H + 400) - 200;
      const g = ctx.createRadialGradient(x, y, 0, x, y, b.r); g.addColorStop(0, rgbStr(b.c, b.a)); g.addColorStop(1, rgbStr(b.c, 0));
      ctx.fillStyle = g; ctx.fillRect(x - b.r, y - b.r, b.r * 2, b.r * 2);
    }
    for (const s of stars) {
      const x = mod(s.x - cam.x * 0.22, W + 40) - 20, y = mod(s.y - cam.y * 0.22, H + 40) - 20;
      ctx.fillStyle = `rgba(235,228,255,${0.25 + 0.35 * (0.5 + 0.5 * Math.sin(t * s.f + s.p))})`;
      ctx.fillRect(x, y, s.s, s.s);
    }
    for (const s of sparkles) { // a few four-point twinkles
      const x = mod(s.x - cam.x * 0.16, W + 200) - 100, y = mod(s.y - cam.y * 0.16, H + 200) - 100, a = Math.max(0, Math.sin(t * s.f + s.p)) ** 3;
      if (a < 0.02) continue;
      ctx.fillStyle = `rgba(255,248,255,${0.75 * a})`; ctx.beginPath();
      ctx.moveTo(x, y - s.s); ctx.quadraticCurveTo(x, y, x + s.s, y); ctx.quadraticCurveTo(x, y, x, y + s.s); ctx.quadraticCurveTo(x, y, x - s.s, y); ctx.quadraticCurveTo(x, y, x, y - s.s); ctx.fill();
    }
    // a big soft moon that hardly moves
    { const mx = moon.x, my = moon.y, r = moon.r; // far away: it stays put while the camera travels
      const g = ctx.createRadialGradient(mx, my, r * 0.6, mx, my, r * 3.2); g.addColorStop(0, 'rgba(255,236,250,0.16)'); g.addColorStop(1, 'rgba(255,236,250,0)');
      ctx.fillStyle = g; ctx.fillRect(mx - r * 3.2, my - r * 3.2, r * 6.4, r * 6.4);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#fbeefc'; ctx.beginPath(); ctx.arc(mx, my, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(196,170,214,0.45)'; for (const [dx, dy, rr] of [[-0.3, -0.2, 0.22], [0.28, 0.18, 0.16], [-0.05, 0.42, 0.12], [0.35, -0.38, 0.09]]) { ctx.beginPath(); ctx.arc(mx + dx * r, my + dy * r, rr * r, 0, Math.PI * 2); ctx.fill(); } }
    ctx.globalCompositeOperation = 'source-over';

    ctx.setTransform(cam.z, 0, 0, cam.z, W / 2 - cam.x * cam.z, H / 2 - cam.y * cam.z);
    const V = { x0: cam.x - W / (2 * cam.z) - 60, x1: cam.x + W / (2 * cam.z) + 60, y0: cam.y - H / (2 * cam.z) - 60, y1: cam.y + H / (2 * cam.z) + 60 };

    // steps: build just ahead of the cat, light spill under each tread, flash on each landing
    for (let j = 0; j < treads.length; j++) {
      const tr = treads[j], prev = treads[j - 1];
      const p = j === 0 ? 1 : Math.max(0, Math.min(1, (t - (tr.t - BUILD)) / 0.45));
      if (p <= 0) continue;
      const x0 = tr.x0, x1 = tr.x1, y = tr.y;
      if (Math.max(x0, x1) < V.x0 || Math.min(x0, x1) > V.x1 || y < V.y0 - 300 || (prev ? prev.y : y) > V.y1) continue;
      const col = treadCol[j];
      // light spill below the tread
      const pr = j === 0 ? 1 : Math.max(0, (p - 0.3) / 0.7), xe = x0 + (x1 - x0) * pr;
      if (pr > 0) {
        const g = ctx.createLinearGradient(0, y, 0, y + 110); g.addColorStop(0, rgbStr(col, 0.16)); g.addColorStop(1, rgbStr(col, 0));
        ctx.fillStyle = g; ctx.fillRect(x0, y, xe - x0, 110);
      }
      // flash from landings
      let flash = 0, fx = x0;
      for (const lh of treadHits[j]) { const tau = t - lh.t; if (tau >= 0 && tau < 0.6) { const f = Math.exp(-tau / 0.14); if (f > flash) { flash = f; fx = lh.x; } } }
      // the neon line: riser (from the step above) then the tread
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      const pts = [];
      if (prev && j > 0) { const rp = Math.min(1, p / 0.3); pts.push([x0, prev.y], [x0, prev.y + (y - prev.y) * rp]); }
      else pts.push([x0, y]);
      if (pr > 0) pts.push([xe, y]);
      neon(ctx, pts, col, 1 + 1.6 * flash, P.glow);
      if (flash > 0.02) {
        const g = ctx.createRadialGradient(fx, y, 0, fx, y, 150); g.addColorStop(0, rgbStr(lighten(col, 0.5), 0.5 * flash)); g.addColorStop(1, rgbStr(col, 0));
        ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(fx - 150, y - 150, 300, 300); ctx.globalCompositeOperation = 'source-over';
      }
    }

    // cats: the ones sitting first, the hopping one on top
    const k = lastAt(hits, t), lastHitT = k >= 0 ? hits[k].t : -9;
    const order = [...cats].sort((a, b) => (isActive(a, t) ? 1 : 0) - (isActive(b, t) ? 1 : 0));
    for (const c of order) {
      if (t < c.appear) continue;
      const pos = catPos(plan, c, t);
      if (pos.x < V.x0 - 100 || pos.x > V.x1 + 100 || pos.y < V.y0 - 200 || pos.y > V.y1 + 200) continue;
      const pose = { sx: 1, sy: 1, rot: 0, eyes: 'open', mouth: 'smile', look: 0.5, tail: t * 2.4 + c.id, bob: 0 };
      let pop = 1;
      if (pos.phase === 'wait') {
        pop = c.id === 0 ? (t < 0.2 ? 0 : t < 0.6 ? backOut((t - 0.2) / 0.4) : 1) : Math.min(1, backOut(Math.min(1, (t - c.appear) / 0.4)));
        pose.look = -0.9;
        const bl = mod(t + blinkSeed[c.id], 3.3); if (bl < 0.12) pose.eyes = 'blink';
        if (c.id === 0 && t < hops[0].t0) pose.look = 0.6;
      } else if (pos.phase === 'fly') {
        const h = hops[pos.hop], dur = h.t1 - h.t0, tau = t - h.t0, u = tau / dur;
        const flip = dur >= 0.62 && h.apex >= plan.catSize * 1.2;
        pose.rot = flip ? Math.PI * 2 * smooth(Math.min(1, Math.max(0, (u - 0.08) / 0.84))) : 0.16 * Math.sin(Math.PI * u);
        if (tau < 0.07) { const q = 1 - tau / 0.07; pose.sy = 1 - 0.24 * q; pose.sx = 1 + 0.16 * q; }
        else { const q = Math.exp(-(tau - 0.07) / 0.09); pose.sy = 1 + 0.13 * q; pose.sx = 1 - 0.08 * q; }
        if (tau < 0.13) pose.eyes = 'happy'; else if (flip || h.apex > plan.catSize * 1.5) pose.eyes = 'wide';
        if (tau < 0.24 && h.from >= 0) pose.mouth = 'open';
        pose.look = 0.9; pose.tail = t * 7;
      } else { // sitting after its run: nods along with every note, blinks now and then
        const tau = t - c.rest.t;
        if (tau >= 0 && tau < 0.07) { const q = 1 - tau / 0.07; pose.sy = 1 - 0.24 * q; pose.sx = 1 + 0.16 * q; }
        else if (tau >= 0 && tau < 0.3) { const q = Math.exp(-(tau - 0.07) / 0.06); pose.sy = 1 + 0.06 * q; }
        if (tau >= 0 && tau < 0.16) pose.eyes = 'happy';
        if (tau >= 0 && tau < 0.26) pose.mouth = 'open';
        pose.bob = lastHitT > c.rest.t + 0.05 ? Math.exp(-(t - lastHitT) / 0.12) : 0;
        const bl = mod(t + blinkSeed[c.id], 3.7); if (bl < 0.12 && pose.eyes === 'open') pose.eyes = 'blink';
        pose.look = 0.6;
      }
      ctx.save(); ctx.translate(pos.x, pos.y); ctx.scale(cs * pop, cs * pop);
      const halo = ctx.createRadialGradient(0, -62, 10, 0, -62, 105); halo.addColorStop(0, 'rgba(255,240,255,0.10)'); halo.addColorStop(1, 'rgba(255,240,255,0)');
      ctx.fillStyle = halo; ctx.fillRect(-110, -170, 220, 220);
      drawCat(ctx, c.look, pose);
      ctx.restore();
    }

    // music notes float up from each landing
    for (let i = Math.max(0, k - 6); i <= k; i++) {
      const tau = t - hits[i].t; if (tau < 0 || tau > 1.1) continue;
      const L = landings[i], u = tau / 1.1, side = i % 2 ? 1 : -1;
      const x = L.x + side * (38 + 14 * Math.sin(tau * 9)) * cs, y = L.y - (150 + 120 * smooth(u)) * cs;
      noteGlyph(ctx, x, y, 46 * cs * (0.7 + 0.3 * backOut(Math.min(1, tau / 0.25))), rgbStr(lighten(hitCol[i], 0.2)), 1 - u * u, side * 0.2);
    }

    // the last landing: a little fan of notes
    if (t > tLast && t < tLast + 2.2) {
      const L = landings[landings.length - 1], tau = t - tLast;
      for (let q = 0; q < 7; q++) {
        const u = Math.min(1, (tau - q * 0.06) / 1.6); if (u <= 0) continue;
        const a = -Math.PI / 2 + (q - 3) * 0.42, d = (120 + 160 * smooth(u)) * cs;
        noteGlyph(ctx, L.x + Math.cos(a) * d, L.y - 70 * cs + Math.sin(a) * d, 52 * cs, rgbStr(lighten(ramp(P.notes, q / 6), 0.15)), 1 - u * u, (q - 3) * 0.15);
      }
    }

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    return overlays(ctx, plan, t, P, tLast);
  }

  const isActive = (c, t) => { const p = catPos(plan, c, t); return p.phase === 'fly'; };
  function probe(t) {
    const cam = camera(t), out = cats.map((c) => { const p = catPos(plan, c, t); return { id: c.id, x: p.x, y: p.y, phase: p.phase, sx: (p.x - cam.x) * cam.z + W / 2, sy: (p.y - cam.y) * cam.z + H / 2 }; });
    // the cat whose turn it is (same rule as the camera): the first one that hasn't finished its run
    const turn = cats.find((c) => { const h0 = hops[c.hops[0]], h1 = hops[c.hops[c.hops.length - 1]]; return t <= h1.t1 + 1e-6 && (c.id === 0 || t >= h0.t0); }) || cats[cats.length - 1];
    const act = out[turn.id];
    return { cats: out, sx: act.sx, sy: act.sy - plan.catSize * 0.5 * cam.z, size: plan.catSize * cam.z };
  }
  const scratch = document.createElement('canvas'); scratch.width = W; scratch.height = H; const sctx = scratch.getContext('2d');
  return { frame, probe, textBoxes: (t) => overlays(sctx, plan, t, P, tLast) };
}

const smooth = (u) => u * u * (3 - 2 * u);
const BUILD = 1.9; // a step starts building this many seconds before the cat lands on it
function neon(ctx, pts, col, boost, glow) {
  if (pts.length < 2) return;
  const path = () => { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); };
  ctx.globalCompositeOperation = 'lighter';
  path(); ctx.strokeStyle = rgbStr(col, 0.12 * glow * Math.min(2, boost)); ctx.lineWidth = 40; ctx.stroke();
  path(); ctx.strokeStyle = rgbStr(col, 0.22 * glow * Math.min(2, boost)); ctx.lineWidth = 20; ctx.stroke();
  path(); ctx.strokeStyle = rgbStr(col, 0.4 * glow * Math.min(2, boost)); ctx.lineWidth = 11; ctx.stroke();
  ctx.globalCompositeOperation = 'source-over';
  path(); ctx.strokeStyle = rgbStr(lighten(col, 0.3), 1); ctx.lineWidth = 7.5; ctx.stroke();
  path(); ctx.strokeStyle = rgbStr(lighten(col, 0.78 + 0.2 * Math.min(1, boost - 1)), 1); ctx.lineWidth = 3; ctx.stroke();
}
