// Shared drawing helpers: palettes, colour maths, text pills, music-note glyphs, film-free dither.
import { RNG } from '../shared/rng.js';

export const PALETTES = {
  // grid-bounce
  plum: {
    void: '#07060c', tile: '#2b2049', tileHi: '#35295a', gap: '#1b1430', floor: '#0e0a18', board: '#130e22',
    notes: ['#ff4d8d', '#ff8a3d', '#ffd43b', '#4ee39a', '#36c5f0', '#8b7dff'], ball: '#fff6e6', pill: '#fff6e6', pillInk: '#1d1533', glow: 1,
  },
  ember: {
    void: '#0b0705', tile: '#3a2418', tileHi: '#46301f', gap: '#24150d', floor: '#120b07', board: '#1a100a',
    notes: ['#ff5e5b', '#ff9f1c', '#ffd166', '#c7f464', '#5ee6c8', '#7ad3ff'], ball: '#fffaf0', pill: '#fffaf0', pillInk: '#2b170c', glow: 1,
  },
  mint: {
    void: '#e9efe9', tile: '#d9e6dd', tileHi: '#e4efe7', gap: '#c5d6ca', floor: '#1d2b2a', board: '#c9d8ce',
    notes: ['#ff5d73', '#ff9b42', '#f6c445', '#2ec27e', '#1fa2d6', '#6c5ce7'], ball: '#ffffff', pill: '#1d2b2a', pillInk: '#f4fbf6', glow: 0.6,
  },
  // neon-stairs
  midnight: {
    top: '#0b0720', bottom: '#1a0c2e', stars: '#e9e4ff',
    notes: ['#ff4fd8', '#ff6f91', '#ffb347', '#ffe066', '#5bf0b0', '#4cc9ff', '#9b7bff'], pill: '#fff4fb', pillInk: '#22123a', glow: 1,
  },
  aurora: {
    top: '#04121a', bottom: '#0b2230', stars: '#dff7ff',
    notes: ['#7cff6b', '#39f3c7', '#3fd0ff', '#6f8cff', '#b06bff', '#ff6bd6'], pill: '#effffa', pillInk: '#062028', glow: 1,
  },
  // studio-drop
  studio: {
    top: '#121318', mid: '#0c0d11', bottom: '#060608', ball: [226, 34, 46],
    notes: ['#ff5a4e', '#ff9f43', '#ffd166', '#7ee081', '#3ec7e0', '#5b8cff', '#b07bff'], pill: '#f5f1ea', pillInk: '#16161c', glow: 1,
  },
  sunset: {
    top: '#160822', bottom: '#3a1030', stars: '#ffe9d6',
    notes: ['#ffd166', '#ff9f43', '#ff6b6b', '#ff4f9a', '#c56bff', '#6b8bff'], pill: '#fff3e6', pillInk: '#2a0f24', glow: 1,
  },
};

export const hexRgb = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
export const rgbStr = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
export const mix = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
// a colour from a list of stops, u in 0..1
export function ramp(stops, u) {
  const c = stops.map(hexRgb), x = Math.max(0, Math.min(1, u)) * (c.length - 1), i = Math.min(c.length - 2, Math.floor(x));
  return mix(c[i], c[i + 1], x - i);
}
export const lighten = (c, u) => mix(c, [255, 255, 255], u);

export const FONT = 'Fredoka, system-ui, sans-serif';

// A rounded pill with text. Returns its box (for the safe-zone check). (x, y) = centre.
export function pill(ctx, text, x, y, size, o = {}) {
  ctx.save();
  ctx.font = `${o.weight || 700} ${size}px ${FONT}`;
  const icon = o.icon ? size * 0.95 : 0;
  const tw = ctx.measureText(text).width, padX = size * 0.62, padY = size * 0.36;
  const w = tw + padX * 2 + icon, h = size * 1.2 + padY * 0.5;
  const s = o.scale ?? 1, a = o.alpha ?? 1;
  ctx.translate(x, y); ctx.scale(s, s); ctx.globalAlpha = a;
  if (o.shadow !== false) { ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = size * 0.5; ctx.shadowOffsetY = size * 0.12; }
  ctx.fillStyle = o.bg; roundRect(ctx, -w / 2, -h / 2, w, h, h / 2); ctx.fill();
  ctx.shadowColor = 'transparent';
  if (o.tail) { ctx.beginPath(); ctx.moveTo(-w * 0.18, h / 2 - 2); ctx.lineTo(-w * 0.26, h / 2 + size * 0.42); ctx.lineTo(-w * 0.06, h / 2 - 2); ctx.closePath(); ctx.fill(); }
  ctx.fillStyle = o.ink; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(text, -w / 2 + padX + icon, size * 0.04);
  if (o.icon) noteGlyph(ctx, -w / 2 + padX + icon * 0.38, size * 0.02, size * 0.9, o.iconColor || o.ink, 1);
  ctx.restore();
  return { x: x - (w * s) / 2, y: y - (h * s) / 2, w: w * s, h: h * s, text };
}

export function roundRect(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

// A beamed-eighth-note style glyph drawn in code (no font). (x, y) = centre, size = height.
export function noteGlyph(ctx, x, y, size, color, alpha = 1, rot = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.globalAlpha *= alpha;
  const s = size / 100;
  ctx.fillStyle = color; ctx.strokeStyle = color; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.ellipse(-14 * s, 30 * s, 17 * s, 12 * s, -0.45, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = 7 * s; ctx.beginPath(); ctx.moveTo(1 * s, 26 * s); ctx.lineTo(1 * s, -42 * s); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(1 * s, -42 * s); ctx.quadraticCurveTo(24 * s, -30 * s, 26 * s, -6 * s); ctx.quadraticCurveTo(20 * s, -22 * s, 1 * s, -24 * s); ctx.closePath(); ctx.fill();
  ctx.restore();
}

// Very light film-free dither so dark gradients don't band after H.264.
export function makeDither(seed = 7) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  const img = x.createImageData(128, 128), r = RNG(`dither:${seed}`);
  for (let i = 0; i < img.data.length; i += 4) { const v = (r.next() * 255) | 0; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255; }
  x.putImageData(img, 0, 0);
  return c;
}

// Title at the top, then the outro lines. Returns text boxes. Shared by both presets.
export function overlays(ctx, plan, t, P, last) {
  const { W, H } = plan, wide = W > H, boxes = [];
  const u = Math.min(W, H) / 100; // 1% of the short side
  const tEnd = last + 0.7;
  const title = plan.text.title;
  if (title && t < tEnd + 0.15) {
    const big = Math.max(0, Math.min(1, (3.0 - t) / 0.45)); // 1 = big intro pill, 0 = small pill
    const pop = t < 0.15 ? 0 : Math.min(1, (t - 0.15) / 0.4);
    const s = (pop < 1 ? backOut(pop) : 1) * (t > tEnd - 0.2 ? Math.max(0, (tEnd + 0.15 - t) / 0.35) : 1);
    const size = (wide ? 4.4 : 5.6) * u * (0.72 + 0.28 * big);
    const y = H * (wide ? 0.1 : 0.115 + 0.02 * big);
    if (s > 0.01) boxes.push(pill(ctx, title, W / 2, y, size, { bg: P.pill, ink: P.pillInk, scale: s, icon: true, iconColor: rgbStr(ramp(P.notes, 0.1)) }));
  }
  if (t >= tEnd) {
    const lines = plan.text.reveal ? [plan.tune.title, `${plan.tune.composer}${plan.tune.year ? ', ' + plan.tune.year : ''}`] : plan.text.outro;
    lines.forEach((line, k) => {
      const u0 = t - tEnd - 0.25 * k; if (u0 <= 0) return;
      const s = backOut(Math.min(1, u0 / 0.4));
      const size = (k === 0 ? (wide ? 4.6 : 5.8) : (wide ? 3.0 : 3.6)) * u;
      const y = H * (wide ? 0.1 : 0.12) + k * size * 1.9;
      boxes.push(pill(ctx, line, W / 2, y, size, { bg: k === 0 ? P.pill : P.pillInk, ink: k === 0 ? P.pillInk : P.pill, scale: s, weight: k === 0 ? 700 : 600 }));
    });
  }
  return boxes;
}
export const backOut = (u) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2); };
