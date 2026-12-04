// Cartoon cats drawn in code (no photos, no images): a round head, pointed ears, big eyes and a tail.
// drawCat(ctx, look, pose): the cat stands with its feet at (0, 0) in the current transform,
// 120 units tall. Pose: { sx, sy (squash/stretch), rot, eyes: 'open'|'happy'|'wide'|'blink',
// mouth: 'smile'|'open', look: -1..1 (pupils left/right), tail: phase, bob: 0..1 }.

const OUT = '#170f24';
export const LOOKS = {
  ginger:   { base: '#f39a3b', dark: '#d2711f', light: '#ffe0b3', ear: '#ffb4a0', eye: '#7fd66a', stripes: true },
  tuxedo:   { base: '#2a2733', dark: '#1b1922', light: '#f6f2ea', ear: '#ff9fb4', eye: '#c9e35b', bib: true, rim: '#9a90c8' },
  snow:     { base: '#f7f3ec', dark: '#e2dbcf', light: '#ffffff', ear: '#ffb0c4', eye: '#6aa8ff' },
  calico:   { base: '#f8f1e6', dark: '#e6dccb', light: '#ffffff', ear: '#ffb0b8', eye: '#f2b544', patches: ['#ef9638', '#2f2a33'] },
  smoke:    { base: '#9ea1b6', dark: '#7f8299', light: '#d9dbe8', ear: '#e9a7bb', eye: '#f4b942', stripes: true },
  midnight: { base: '#24202d', dark: '#17141e', light: '#3a3448', ear: '#6b4a66', eye: '#ffd23f', slit: true, rim: '#a497d6' },
  cream:    { base: '#f2e3c8', dark: '#dcc6a2', light: '#fff6e6', ear: '#8a6650', eye: '#5fb2ff', points: '#7d5a44' },
  tabby:    { base: '#b9895d', dark: '#8d6039', light: '#f2dcbc', ear: '#f0a99a', eye: '#9ad46a', stripes: true },
};

export function drawCat(ctx, lookName, pose = {}) {
  const L = LOOKS[lookName] || LOOKS.ginger;
  const sx = pose.sx ?? 1, sy = pose.sy ?? 1, rot = pose.rot ?? 0, tailPh = pose.tail ?? 0, lookX = pose.look ?? 0.4;
  ctx.save();
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  OUTC = L.rim || OUT; // dark cats get a light outline so they read on a night sky
  // squash and stretch from the feet, rotation around the middle of the cat
  ctx.scale(sx, sy);
  ctx.translate(0, -58); ctx.rotate(rot); ctx.translate(0, 58);
  const ol = 3.4;

  // tail (behind)
  const sw = Math.sin(tailPh) * 10;
  ctx.strokeStyle = OUTC; ctx.lineWidth = 15 + ol * 2;
  ctx.beginPath(); ctx.moveTo(28, -20); ctx.bezierCurveTo(58, -18, 66 + sw * 0.3, -52, 50 + sw, -78); ctx.stroke();
  ctx.strokeStyle = L.points || L.base; ctx.lineWidth = 15;
  ctx.beginPath(); ctx.moveTo(28, -20); ctx.bezierCurveTo(58, -18, 66 + sw * 0.3, -52, 50 + sw, -78); ctx.stroke();
  if (L.stripes) { ctx.strokeStyle = L.dark; ctx.lineWidth = 15; ctx.setLineDash([5, 9]); ctx.beginPath(); ctx.moveTo(44, -24); ctx.bezierCurveTo(60, -24, 64 + sw * 0.3, -52, 50 + sw, -78); ctx.stroke(); ctx.setLineDash([]); }

  // body
  blob(ctx, () => { ctx.ellipse(0, -36, 39, 35, 0, 0, Math.PI * 2); }, L.base, ol);
  ctx.save(); ctx.beginPath(); ctx.ellipse(0, -36, 39, 35, 0, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = L.dark; ctx.globalAlpha = 0.5; ctx.beginPath(); ctx.ellipse(0, -6, 44, 18, 0, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
  if (L.bib || L.patches || L.stripes) {
    if (L.bib) { ctx.fillStyle = L.light; ctx.beginPath(); ctx.ellipse(0, -34, 20, 28, 0, 0, Math.PI * 2); ctx.fill(); }
    if (L.patches) { ctx.fillStyle = L.patches[1]; ctx.beginPath(); ctx.ellipse(24, -44, 20, 16, 0.5, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = L.patches[0]; ctx.beginPath(); ctx.ellipse(-26, -24, 18, 14, -0.3, 0, Math.PI * 2); ctx.fill(); }
    if (L.stripes) { ctx.strokeStyle = L.dark; ctx.lineWidth = 5; for (const y of [-52, -38, -24]) { ctx.beginPath(); ctx.moveTo(-40, y); ctx.quadraticCurveTo(-30, y + 3, -22, y - 1); ctx.stroke(); ctx.beginPath(); ctx.moveTo(40, y); ctx.quadraticCurveTo(30, y + 3, 22, y - 1); ctx.stroke(); } }
  }
  ctx.restore();

  // front paws
  for (const px of [-15, 15]) blob(ctx, () => { ctx.ellipse(px, -6, 12.5, 8.5, 0, 0, Math.PI * 2); }, L.bib ? L.light : (L.points || L.light), ol * 0.9);

  // head
  const hy = -84 + (pose.bob ?? 0) * 3;
  ctx.save(); ctx.translate(0, hy);
  // ears
  for (const s of [-1, 1]) {
    const ear = () => { ctx.moveTo(s * 40, -6); ctx.quadraticCurveTo(s * 40, -40, s * 32, -50); ctx.quadraticCurveTo(s * 20, -40, s * 8, -32); ctx.closePath(); };
    blob(ctx, ear, L.points || (L.patches ? (s < 0 ? L.patches[0] : L.patches[1]) : L.base), ol);
    ctx.fillStyle = L.ear; ctx.beginPath(); ctx.moveTo(s * 34, -14); ctx.quadraticCurveTo(s * 34, -36, s * 30, -42); ctx.quadraticCurveTo(s * 22, -34, s * 15, -29); ctx.closePath(); ctx.fill();
  }
  blob(ctx, () => { ctx.ellipse(0, 0, 45, 38, 0, 0, Math.PI * 2); }, L.base, ol);
  ctx.save(); ctx.beginPath(); ctx.ellipse(0, 0, 45, 38, 0, 0, Math.PI * 2); ctx.clip();
  if (L.patches) { ctx.fillStyle = L.patches[0]; ctx.beginPath(); ctx.ellipse(-30, -16, 26, 22, 0.3, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = L.patches[1]; ctx.beginPath(); ctx.ellipse(34, -20, 20, 17, -0.4, 0, Math.PI * 2); ctx.fill(); }
  if (L.stripes) { ctx.fillStyle = L.dark; for (const [x, w] of [[-12, 5], [0, 6], [12, 5]]) { ctx.beginPath(); ctx.ellipse(x, -33, w, 9, 0, 0, Math.PI * 2); ctx.fill(); } }
  if (L.points) { ctx.fillStyle = L.points; ctx.globalAlpha = 0.85; ctx.beginPath(); ctx.ellipse(0, 10, 26, 22, 0, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1; }
  if (L.bib) { ctx.fillStyle = L.light; ctx.beginPath(); ctx.moveTo(0, -10); ctx.quadraticCurveTo(-24, 6, -16, 30); ctx.lineTo(16, 30); ctx.quadraticCurveTo(24, 6, 0, -10); ctx.fill(); }
  if (L.rim) { ctx.strokeStyle = L.rim; ctx.lineWidth = 3; ctx.globalAlpha = 0.8; ctx.beginPath(); ctx.ellipse(0, 2, 41, 34, 0, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke(); ctx.globalAlpha = 1; }
  // muzzle
  ctx.fillStyle = L.points ? '#efe0c8' : L.light; ctx.globalAlpha = L.points ? 0 : 0.9;
  ctx.beginPath(); ctx.ellipse(-8, 12, 13, 10, 0, 0, Math.PI * 2); ctx.ellipse(8, 12, 13, 10, 0, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
  ctx.restore();
  // cheeks
  ctx.fillStyle = '#ff7aa8'; ctx.globalAlpha = 0.32; ctx.beginPath(); ctx.ellipse(-28, 10, 9, 6, 0, 0, Math.PI * 2); ctx.ellipse(28, 10, 9, 6, 0, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
  // eyes
  const eyes = pose.eyes || 'open';
  for (const s of [-1, 1]) {
    const ex = s * 17, ey = -4;
    if (eyes === 'happy' || eyes === 'blink') {
      ctx.strokeStyle = OUT; ctx.lineWidth = 4.5; ctx.beginPath();
      if (eyes === 'happy') { ctx.moveTo(ex - 8, ey + 3); ctx.quadraticCurveTo(ex, ey - 8, ex + 8, ey + 3); } else { ctx.moveTo(ex - 8, ey); ctx.quadraticCurveTo(ex, ey + 4, ex + 8, ey); }
      ctx.stroke(); continue;
    }
    const big = eyes === 'wide' ? 1.22 : 1;
    ctx.fillStyle = OUT; ctx.beginPath(); ctx.ellipse(ex, ey, 10.5 * big, 12.5 * big, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = L.eye; ctx.beginPath(); ctx.ellipse(ex + lookX * 1.5, ey + 0.5, 8.2 * big, 10.2 * big, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = OUT; ctx.beginPath(); ctx.ellipse(ex + lookX * 3, ey + 1, (L.slit ? 2.6 : 5.2) * big, 8.2 * big, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(ex + lookX * 3 + 3, ey - 4, 3.2 * big, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(ex + lookX * 3 - 2.5, ey + 4, 1.4 * big, 0, Math.PI * 2); ctx.fill();
  }
  // nose + mouth
  ctx.fillStyle = L.base === '#24202d' || L.base === '#2a2733' ? '#ff8fb0' : '#ff7f9f';
  ctx.beginPath(); ctx.moveTo(-5, 7); ctx.quadraticCurveTo(0, 5, 5, 7); ctx.quadraticCurveTo(0, 13, -5, 7); ctx.fill();
  ctx.strokeStyle = OUT; ctx.lineWidth = 2.6;
  if (pose.mouth === 'open') {
    ctx.fillStyle = '#5a1730'; ctx.beginPath(); ctx.ellipse(0, 19, 7, 8.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ff7f9f'; ctx.beginPath(); ctx.ellipse(0, 23, 4.5, 3.4, 0, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.beginPath(); ctx.moveTo(0, 11); ctx.quadraticCurveTo(-1, 17, -7, 16); ctx.moveTo(0, 11); ctx.quadraticCurveTo(1, 17, 7, 16); ctx.stroke();
  }
  // whiskers
  ctx.strokeStyle = L.base === '#24202d' || L.base === '#2a2733' ? 'rgba(235,228,255,0.75)' : 'rgba(40,28,52,0.55)'; ctx.lineWidth = 1.8;
  for (const s of [-1, 1]) for (const [dy, dd] of [[-2, -4], [4, 0], [10, 5]]) { ctx.beginPath(); ctx.moveTo(s * 24, 10 + dy * 0.3); ctx.lineTo(s * 50, 6 + dy + dd * 0.6); ctx.stroke(); }
  ctx.restore();
  ctx.restore();
}

let OUTC = OUT;
function blob(ctx, shape, fill, ol) {
  ctx.beginPath(); shape(); ctx.strokeStyle = OUTC; ctx.lineWidth = ol * 2; ctx.stroke();
  ctx.fillStyle = fill; ctx.fill();
}
