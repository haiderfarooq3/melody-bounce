// studio-drop look: a glossy red ball drops through a dark studio and bounces off floating instruments,
// one landing per note. Each landing spot is its own object (a xylophone key, a drum or a glass tone
// block) in the note's colour, drawn with a lit top face and a shaded front so it reads as 3D. The
// object fades in just ahead of the ball, dips and lights up when hit, and sends a ring out.
import { camAt, catPos, lastAt } from '../shared/motion.js';
import { RNG } from '../shared/rng.js';
import { PALETTES, ramp, rgbStr, lighten, mix, overlays, makeDither, noteGlyph, backOut } from './common.js';

export function create(plan, ctx) {
  const P = PALETTES[plan.palette] || PALETTES.studio;
  const { W, H, hops, treads, cats, landings } = plan;
  const hits = plan.hits, br = plan.catSize * 0.36; // ball radius (world px)
  const hitCol = hits.map((h) => ramp(P.notes, h.u));
  const treadCol = treads.map((tr) => (tr.notes.length ? hitCol[tr.notes[0]] : ramp(P.notes, 0.5)));
  const tLast = hits[hits.length - 1].t;
  const R = RNG(`drop-bg:${plan.seed}`);
  const KINDS = ['bar', 'drum', 'block'];
  const kind = treads.map((tr, j) => (tr.start ? 'stand' : tr.final ? 'drum' : KINDS[R.int(0, KINDS.length - 1)]));
  const motes = Array.from({ length: 70 }, () => ({ x: R.range(0, W + 200), y: R.range(0, H + 200), s: R.range(1.2, 3.4), f: R.range(0.2, 0.7), p: R.range(0, 6.28), d: R.range(0.15, 0.45) }));
  const treadHits = treads.map((tr) => tr.notes.map((i) => ({ t: hits[i].t, x: landings[i].x, i })));
  // the studio is fixed on screen: bake the backdrop (dark gradient, a soft key light, dither) once
  const back = document.createElement('canvas'); back.width = W; back.height = H; { const b = back.getContext('2d');
    const g = b.createLinearGradient(0, 0, 0, H); g.addColorStop(0, P.top); g.addColorStop(0.6, P.mid || P.bottom); g.addColorStop(1, P.bottom);
    b.fillStyle = g; b.fillRect(0, 0, W, H);
    const lx = W * 0.5, ly = -H * 0.1, rg = b.createRadialGradient(lx, ly, 0, lx, ly, H * 0.95); rg.addColorStop(0, 'rgba(255,248,236,0.16)'); rg.addColorStop(0.55, 'rgba(255,248,236,0.04)'); rg.addColorStop(1, 'rgba(255,248,236,0)');
    b.fillStyle = rg; b.fillRect(0, 0, W, H);
    const vg = b.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.55)');
    b.fillStyle = vg; b.fillRect(0, 0, W, H);
    b.globalAlpha = 0.05; b.fillStyle = b.createPattern(makeDither(plan.seed), 'repeat'); b.fillRect(0, 0, W, H); }

  const camera = (t) => { const c = camAt(plan, t), k = lastAt(hits, t); if (k >= 0) c.z *= 1 + 0.01 * Math.exp(-(t - hits[k].t) / 0.1); return c; };
  const mod = (a, n) => ((a % n) + n) % n;
  const ball = cats[0];

  function drawObject(j, x0, x1, y, col, flash, dip, p) {
    const k = kind[j], w = x1 - x0, cx = (x0 + x1) / 2, s = 0.75 + 0.25 * backOut(p);
    ctx.save(); ctx.translate(cx, y + dip); ctx.scale(s, s); ctx.globalAlpha = Math.min(1, p * 1.6);
    const hw = w / 2, lit = lighten(col, 0.35 + 0.4 * flash), dark = mix(col, [10, 10, 18], 0.55);
    // soft shadow cast far below (it floats)
    const sh = ctx.createRadialGradient(0, 120, 4, 0, 120, hw * 1.1); sh.addColorStop(0, 'rgba(0,0,0,0.35)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sh; ctx.beginPath(); ctx.ellipse(0, 120, hw * 1.1, 22, 0, 0, Math.PI * 2); ctx.fill();
    if (k === 'drum' || k === 'stand') {
      const ry = Math.min(18, hw * 0.28), body = k === 'stand' ? 26 : 46;
      const sg = ctx.createLinearGradient(-hw, 0, hw, 0); sg.addColorStop(0, rgbStr(dark)); sg.addColorStop(0.35, rgbStr(k === 'stand' ? [70, 74, 86] : col)); sg.addColorStop(1, rgbStr(mix(dark, [0, 0, 0], 0.4)));
      ctx.fillStyle = sg; ctx.beginPath(); ctx.moveTo(-hw, 0); ctx.lineTo(-hw, body); ctx.ellipse(0, body, hw, ry, 0, Math.PI, 0, true); ctx.lineTo(hw, 0); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(220,226,240,0.8)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(0, body - 4, hw, ry, 0, 0, Math.PI); ctx.stroke();
      const tg = ctx.createLinearGradient(0, -ry, 0, ry); tg.addColorStop(0, k === 'stand' ? '#9aa0b0' : '#f6f1e8'); tg.addColorStop(1, k === 'stand' ? '#6a7080' : '#d8d0c2');
      ctx.fillStyle = tg; ctx.beginPath(); ctx.ellipse(0, 0, hw, ry, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = rgbStr(lighten([200, 206, 222], 0.3 * flash)); ctx.lineWidth = 4; ctx.stroke();
      if (flash > 0.02) { ctx.fillStyle = rgbStr(lit, 0.55 * flash); ctx.beginPath(); ctx.ellipse(0, 0, hw * 0.8, ry * 0.7, 0, 0, Math.PI * 2); ctx.fill(); }
    } else if (k === 'bar') {
      const d = 12, th = 26; // top face depth and front thickness
      ctx.fillStyle = rgbStr(dark); ctx.beginPath(); ctx.roundRect(-hw, 0, w, th, 6); ctx.fill();
      const fg = ctx.createLinearGradient(0, 0, 0, th); fg.addColorStop(0, rgbStr(col)); fg.addColorStop(1, rgbStr(dark));
      ctx.fillStyle = fg; ctx.beginPath(); ctx.roundRect(-hw, 2, w, th - 2, 6); ctx.fill();
      const tg = ctx.createLinearGradient(0, -d, 0, d); tg.addColorStop(0, rgbStr(lighten(lit, 0.2))); tg.addColorStop(1, rgbStr(lit));
      ctx.fillStyle = tg; ctx.beginPath(); ctx.moveTo(-hw + 10, -d); ctx.lineTo(hw - 10, -d); ctx.lineTo(hw, 2); ctx.lineTo(-hw, 2); ctx.closePath(); ctx.fill();
      for (const sx of [-hw * 0.62, hw * 0.62]) { ctx.fillStyle = '#e8ecf4'; ctx.beginPath(); ctx.ellipse(sx, -d * 0.45, 6, 3.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(sx, -d * 0.35, 3, 1.6, 0, 0, Math.PI * 2); ctx.fill(); }
    } else { // glass tone block
      const d = 14, th = 34;
      ctx.fillStyle = rgbStr(col, 0.55); ctx.beginPath(); ctx.roundRect(-hw, 0, w, th, 8); ctx.fill();
      ctx.strokeStyle = rgbStr(lighten(col, 0.5), 0.9); ctx.lineWidth = 2.5; ctx.stroke();
      ctx.fillStyle = rgbStr(lit, 0.85); ctx.beginPath(); ctx.moveTo(-hw + 12, -d); ctx.lineTo(hw - 12, -d); ctx.lineTo(hw, 2); ctx.lineTo(-hw, 2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.beginPath(); ctx.roundRect(-hw + 10, 8, w * 0.35, 6, 3); ctx.fill();
    }
    ctx.restore();
    if (flash > 0.02) { // light spill
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(cx, y, 0, cx, y, Math.max(120, w)); g.addColorStop(0, rgbStr(lighten(col, 0.4), 0.42 * flash)); g.addColorStop(1, rgbStr(col, 0));
      ctx.fillStyle = g; ctx.fillRect(cx - Math.max(120, w), y - Math.max(120, w), 2 * Math.max(120, w), 2 * Math.max(120, w));
      ctx.globalCompositeOperation = 'source-over';
    }
  }

  function frame(t) {
    const cam = camera(t);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.shadowBlur = 0; ctx.shadowColor = 'transparent';
    ctx.drawImage(back, 0, 0);
    // dust in the key light (parallax)
    for (const m of motes) {
      const x = mod(m.x - cam.x * m.d + 30 * Math.sin(t * m.f + m.p), W + 200) - 100, y = mod(m.y - cam.y * m.d - t * 8, H + 200) - 100;
      ctx.fillStyle = `rgba(255,244,228,${0.10 + 0.14 * (0.5 + 0.5 * Math.sin(t * m.f * 3 + m.p))})`; ctx.beginPath(); ctx.arc(x, y, m.s, 0, Math.PI * 2); ctx.fill();
    }
    ctx.setTransform(cam.z, 0, 0, cam.z, W / 2 - cam.x * cam.z, H / 2 - cam.y * cam.z);
    const V = { x0: cam.x - W / (2 * cam.z) - 80, x1: cam.x + W / (2 * cam.z) + 80, y0: cam.y - H / (2 * cam.z) - 80, y1: cam.y + H / (2 * cam.z) + 200 };
    const pos = catPos(plan, ball, t);
    // the objects (a gap between neighbours so each one floats on its own)
    for (let j = 0; j < treads.length; j++) {
      const tr = treads[j];
      const p = j === 0 ? 1 : Math.max(0, Math.min(1, (t - (tr.t - BUILD)) / 0.5));
      if (p <= 0) continue;
      const gap = Math.min(16, (tr.x1 - tr.x0) * 0.12), x0 = tr.x0 + gap, x1 = tr.x1 - gap;
      if (x1 < V.x0 || x0 > V.x1 || tr.y < V.y0 || tr.y > V.y1) continue;
      let flash = 0, dip = 0;
      for (const lh of treadHits[j]) { const tau = t - lh.t; if (tau >= 0 && tau < 0.7) { flash = Math.max(flash, Math.exp(-tau / 0.16)); dip = Math.max(dip, 9 * Math.exp(-tau / 0.09) * Math.sin(Math.min(Math.PI, tau * 40) + 0.3)); } }
      drawObject(j, x0, x1, tr.y, treadCol[j], flash, dip, p);
      for (const lh of treadHits[j]) { const tau = t - lh.t; if (tau >= 0 && tau < 0.55) { const u = tau / 0.55; ctx.strokeStyle = rgbStr(lighten(hitCol[lh.i], 0.4), 0.8 * (1 - u)); ctx.lineWidth = 4 * (1 - u) + 1; ctx.beginPath(); ctx.ellipse(lh.x, tr.y, 30 + 120 * u, 8 + 26 * u, 0, 0, Math.PI * 2); ctx.stroke(); } }
    }
    // the ball's shadow on the object it is about to land on
    if (pos.phase === 'fly') { const h = hops[pos.hop], gap = Math.max(0, h.y1 - pos.y), k = Math.max(0.2, 1 - gap / 500); ctx.fillStyle = `rgba(0,0,0,${0.35 * k})`; ctx.beginPath(); ctx.ellipse(pos.x, h.y1 - 2, br * 1.1 * k, br * 0.28 * k, 0, 0, Math.PI * 2); ctx.fill(); }
    // the ball: a short trail, then the glossy sphere with squash on each landing
    const k = lastAt(hits, t);
    let sx = 1, sy = 1;
    if (k >= 0) { const tau = t - hits[k].t; if (tau < 0.06) { const q = 1 - tau / 0.06; sy = 1 - 0.28 * q; sx = 1 + 0.2 * q; } else { const q = Math.exp(-(tau - 0.06) / 0.08); sy = 1 + 0.1 * q; sx = 1 - 0.07 * q; } }
    if (t < 0.5) { const u = backOut(Math.max(0, Math.min(1, (t - 0.1) / 0.4))); sx *= u; sy *= u; }
    if (pos.phase === 'fly') for (let q = 1; q <= 5; q++) { const pp = catPos(plan, ball, t - q * 0.022); ctx.fillStyle = rgbStr(P.ball, 0.12 * (1 - q / 6)); ctx.beginPath(); ctx.arc(pp.x, pp.y - br, br * (1 - q * 0.08), 0, Math.PI * 2); ctx.fill(); }
    ctx.save(); ctx.translate(pos.x, pos.y); ctx.scale(sx, sy); ctx.translate(0, -br);
    const g = ctx.createRadialGradient(-br * 0.35, -br * 0.4, br * 0.08, 0, 0, br); g.addColorStop(0, rgbStr(lighten(P.ball, 0.55))); g.addColorStop(0.45, rgbStr(P.ball)); g.addColorStop(1, rgbStr(mix(P.ball, [0, 0, 0], 0.55)));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, br, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.ellipse(-br * 0.38, -br * 0.45, br * 0.22, br * 0.13, -0.6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // a small note floats up from each hit
    for (let i = Math.max(0, k - 5); i <= k; i++) {
      const tau = t - hits[i].t; if (tau < 0 || tau > 0.9) continue;
      const L = landings[i], u = tau / 0.9, side = i % 2 ? 1 : -1;
      noteGlyph(ctx, L.x + side * 46, L.y - 90 - 110 * u, 36 * (0.7 + 0.3 * backOut(Math.min(1, tau / 0.25))), rgbStr(lighten(hitCol[i], 0.25)), 1 - u * u, side * 0.2);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    return overlays(ctx, plan, t, P, tLast);
  }

  function probe(t) {
    const cam = camera(t), p = catPos(plan, ball, t), o = { id: 0, x: p.x, y: p.y, phase: p.phase, sx: (p.x - cam.x) * cam.z + W / 2, sy: (p.y - cam.y) * cam.z + H / 2 };
    return { cats: [o], sx: o.sx, sy: o.sy - br * cam.z, size: plan.catSize * cam.z };
  }
  const scratch = document.createElement('canvas'); scratch.width = W; scratch.height = H; const sctx = scratch.getContext('2d');
  return { frame, probe, textBoxes: (t) => overlays(sctx, plan, t, P, tLast) };
}
const BUILD = 3.2; // an object starts appearing this many seconds before the ball lands on it
