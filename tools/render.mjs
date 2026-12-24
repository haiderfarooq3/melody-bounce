// Frames through headless Chromium (canvas 2D), audio from lib/synth.mjs, encoding with ffmpeg.
//   still  <piece> <t1,t2,..|auto> <out.png> [--format 9:16|16:9] [--scale 0.4] [--cols N]
//   frames <piece>                     page-level checks (safe zones, contact gaps, determinism); used by `check`
//   export <piece> [out.mp4] [--format F] [--workers 3] [--keep-frames]
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './server.mjs';
import { buildPlan, writePlan, readPiece } from '../lib/plan.mjs';
import { renderAudio, writeWav } from '../lib/synth.mjs';

const SKILL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(path.join(SKILL, 'package.json'));
const GPU_ARGS = process.platform === 'win32' ? ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist']
  : process.platform === 'darwin' ? ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] : ['--enable-gpu', '--ignore-gpu-blocklist'];

export async function openRenderer(pieceDir, plan, planFile, { workers = 1, read = false } = {}) {
  const { chromium } = require('playwright');
  const srv = await serve({ '/engine/': path.join(SKILL, 'engine'), '/piece/': pieceDir });
  const browser = await chromium.launch({ args: process.env.MB_NO_GPU ? [] : GPU_ARGS });
  const rel = path.relative(pieceDir, planFile).split(path.sep).join('/');
  const open = async () => {
    const ctx = await browser.newContext({ viewport: { width: plan.W, height: plan.H }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    page.on('console', (m) => { if (m.type() === 'error') console.log(`  [page] ${m.text()}`); });
    page.on('pageerror', (e) => console.log('  [page error]', e.message));
    await page.goto(`http://127.0.0.1:${srv.port}/engine/page.html?plan=/piece/${rel}${read ? '&read=1' : ''}`);
    await page.waitForFunction(() => window.READY || window.LOAD_ERROR, null, { timeout: 120000 });
    const err = await page.evaluate(() => window.LOAD_ERROR || null);
    if (err) throw new Error('page failed to load: ' + err);
    return page;
  };
  const pages = []; for (let i = 0; i < workers; i++) pages.push(await open());
  return { pages, open, done: async () => { await browser.close(); await srv.close(); } };
}

const frameB64 = (page, t, type = 'image/jpeg', q = 0.94) => page.evaluate(([tt, ty, qq]) => { window.renderFrame(tt); return document.getElementById('c').toDataURL(ty, qq).split(',')[1]; }, [t, type, q]);

export async function stills(pieceDir, plan, planFile, times, outPng, { scale = 0.4, cols = 0 } = {}) {
  const E = await openRenderer(pieceDir, plan, planFile);
  const page = E.pages[0], c = cols || times.length;
  const labels = times.map((t) => `${t.toFixed(2)}s`);
  const b64 = await page.evaluate(async ([ts, sc, cols, labels]) => {
    const src = document.getElementById('c'), w = Math.round(src.width * sc), h = Math.round(src.height * sc), pad = 8, rows = Math.ceil(ts.length / cols);
    const strip = document.createElement('canvas'); strip.width = cols * (w + pad) + pad; strip.height = rows * (h + pad + 30) + pad; const x = strip.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, strip.width, strip.height); x.font = '600 18px Arial'; x.fillStyle = '#222';
    ts.forEach((t, i) => { const cx = pad + (i % cols) * (w + pad), cy = pad + Math.floor(i / cols) * (h + pad + 30); window.renderFrame(t); x.drawImage(src, cx, cy, w, h); x.fillText(labels[i], cx + 4, cy + h + 21); });
    return strip.toDataURL('image/png').split(',')[1];
  }, [times, scale, c, labels]);
  fs.writeFileSync(outPng, Buffer.from(b64, 'base64'));
  await E.done();
  return outPng;
}

// Page-level checks: text and the moving hero inside the Shorts safe zone, the rendered contact at the
// frame nearest each note, and the same frame twice in two fresh pages.
export async function pageChecks(pieceDir, plan, planFile) {
  const E = await openRenderer(pieceDir, plan, planFile, { read: true });
  const page = E.pages[0], { W, H } = plan, wide = W > H, issues = [];
  const safe = wide ? { x0: W * 0.04, x1: W * 0.96, y0: H * 0.04, y1: H * 0.96 } : { x0: W * 0.04, x1: W * 0.96, xLow: W * 0.86, yLow: H * 0.45, y0: H * 0.075, y1: H * 0.8 };
  let n = 0, heroOut = 0;
  for (let t = 0.05; t < plan.duration; t += 0.2) {
    const [boxes, pr] = await page.evaluate((tt) => [window.textBoxes(tt), window.probe(tt)], t); n++;
    for (const b of boxes) {
      const x1 = safe.xLow && b.y + b.h > safe.yLow ? safe.xLow : safe.x1;
      if (b.x < safe.x0 || b.x + b.w > x1 || b.y < safe.y0 || b.y + b.h > safe.y1) issues.push(`${t.toFixed(2)}s text "${b.text}" outside the safe zone`);
    }
    const lastHit = plan.hits[plan.hits.length - 1].t;
    if (t < lastHit + 0.5) { // the ball/cat must stay clear of the Shorts buttons and caption area
      const hx1 = safe.xLow && pr.sy > safe.yLow ? safe.xLow : safe.x1;
      if (pr.sx < safe.x0 || pr.sx > hx1 || pr.sy < safe.y0 + 40 || pr.sy > safe.y1) { heroOut++; if (heroOut <= 5) issues.push(`${t.toFixed(2)}s the ${plan.preset === 'neon-stairs' ? 'cat' : 'square'} is at (${pr.sx.toFixed(0)}, ${pr.sy.toFixed(0)}), outside the safe zone`); }
      for (const b of boxes) if (pr.sx > b.x - 10 && pr.sx < b.x + b.w + 10 && pr.sy > b.y - 10 && pr.sy < b.y + b.h + 10) issues.push(`${t.toFixed(2)}s text "${b.text}" covers the ${plan.preset === 'neon-stairs' ? 'cat' : 'square'}`);
    }
  }
  // determinism: block averages of the same frames in a fresh page
  const probeT = [0.6, plan.duration * 0.37, plan.duration * 0.71, plan.duration - 0.2];
  const sig = (p, t) => p.evaluate((tt) => { window.renderFrame(tt); const c = document.getElementById('c'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, B = 24, out = []; for (let by = 0; by < c.height; by += B) for (let bx = 0; bx < c.width; bx += B) { let s = 0, n = 0; for (let y = by; y < Math.min(by + B, c.height); y += 2) for (let x = bx; x < Math.min(bx + B, c.width); x += 2) { const i = (y * c.width + x) * 4; s += d[i] + d[i + 1] + d[i + 2]; n += 3; } out.push(s / n); } return out; }, t);
  const h1 = []; for (const t of probeT) h1.push(await sig(page, t));
  const page2 = await E.open(); const h2 = [];
  for (const t of [...probeT].reverse()) h2.unshift(await sig(page2, t));
  let worst = 0; h1.forEach((a, i) => a.forEach((v, j) => { worst = Math.max(worst, Math.abs(v - h2[i][j])); }));
  // the rendered position at each note time matches the planned contact point
  let posErr = 0;
  for (let i = 0; i < plan.hits.length; i++) {
    const h = plan.hits[i], pr = await page.evaluate((tt) => window.probe(tt), h.t);
    const want = plan.landings ? plan.landings[i] : h;
    const got = plan.landings ? pr.cats.find((c) => Math.abs(c.x - want.x) < 1e-6 + 200 && Math.abs(c.y - want.y) < 200 && c.phase !== 'wait') : pr;
    if (!got) { issues.push(`note ${i + 1}: nobody at the landing spot`); continue; }
    posErr = Math.max(posErr, Math.hypot(got.x - want.x, got.y - want.y));
  }
  await E.done();
  return { issues: [...new Set(issues)], samples: n, deterministic: worst < 0.75, worst, posErr };
}

export async function exportVideo(pieceDir, plan, planFile, outMp4, { workers = 3, keepFrames = false, log = console.log } = {}) {
  const RENDERS = path.join(pieceDir, 'renders'), tag = plan.format.replace(':', 'x'), FR = path.join(RENDERS, `frames-${tag}`);
  fs.mkdirSync(RENDERS, { recursive: true }); fs.rmSync(FR, { recursive: true, force: true }); fs.mkdirSync(FR, { recursive: true });
  const t0 = Date.now();
  // audio first (fast), so a broken mix fails before the long part
  const A = renderAudio(plan);
  const raw = path.join(RENDERS, `mix-raw-${tag}.wav`), mix = path.join(RENDERS, `mix-${tag}.wav`);
  writeWav(raw, [A.L, A.R]); writeWav(path.join(RENDERS, `hits-${tag}.wav`), [A.stem]);
  const I0 = measureLufs(raw);
  const gain = I0 == null ? 0 : -14 - I0;
  const r1 = spawnSync('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-i', raw, '-af', `volume=${gain.toFixed(2)}dB,alimiter=limit=0.84:attack=2:release=40:level=false:latency=1`, '-ar', '48000', '-c:a', 'pcm_s16le', mix]);
  if (r1.status !== 0) throw new Error('audio level pass failed: ' + String(r1.stderr));
  log(`audio: ${(plan.duration).toFixed(2)}s, raw ${I0} LUFS -> ${measureLufs(mix)} LUFS`);
  // frames
  const E = await openRenderer(pieceDir, plan, planFile, { workers });
  const N = plan.frames, per = Math.ceil(N / workers); let done = 0;
  await Promise.all(E.pages.map(async (page, w) => {
    for (let i = w * per; i < Math.min(N, (w + 1) * per); i++) {
      const b64 = await frameB64(page, i / plan.fps);
      fs.writeFileSync(path.join(FR, `f${String(i).padStart(5, '0')}.jpg`), Buffer.from(b64, 'base64'));
      if (++done % 150 === 0) log(`  ${done}/${N} frames, ${((Date.now() - t0) / done).toFixed(0)} ms/frame`);
    }
  }));
  await E.done();
  log(`frames: ${N} in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  const final = path.join(RENDERS, `final-${tag}.mp4`);
  // ffmpeg 6 and newer: hold 1 second instead of 10 of unpacked pictures in memory while the sound catches up
  // (about 1 GB less at 1080x1920); older versions don't know the option, so ask first
  const SHORTEST = (spawnSync('ffmpeg', ['-hide_banner', '-h', 'long'], { encoding: 'utf8' }).stdout || '').includes('-shortest_buf_duration')
    ? ['-shortest', '-shortest_buf_duration', '1'] : ['-shortest'];
  const vargs = ['-y', '-hide_banner', '-loglevel', 'error', '-framerate', String(plan.fps), '-i', path.join(FR, 'f%05d.jpg'), '-i', mix,
    '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-r', String(plan.fps), '-frames:v', String(N),
    '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', ...SHORTEST, '-movflags', '+faststart', final];
  const r = spawnSync('ffmpeg', vargs, { stdio: 'inherit' });
  if (r.status !== 0) throw new Error('ffmpeg encode failed');
  if (!keepFrames) fs.rmSync(FR, { recursive: true, force: true });
  const I = measureLufs(final);
  log(`wrote ${final} (${(fs.statSync(final).size / 1e6).toFixed(1)} MB, ${I} LUFS) in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  if (outMp4) { fs.mkdirSync(path.dirname(outMp4), { recursive: true }); fs.copyFileSync(final, outMp4); log('-> ' + outMp4); }
  return { final, lufs: I };
}

export function measureLufs(f) {
  const m = spawnSync('ffmpeg', ['-nostats', '-hide_banner', '-i', f, '-af', 'ebur128=framelog=quiet', '-f', 'null', '-'], { encoding: 'utf8' });
  const x = /I:\s+(-?[\d.]+) LUFS/.exec(m.stderr || ''); return x ? +x[1] : null;
}

// CLI (used by bin/melody-bounce.mjs)
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const argv = process.argv.slice(2), cmd = argv[0];
  const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
  const VALUED = new Set(['--format', '--scale', '--workers', '--cols', '--seed']);
  const pos = []; for (let i = 1; i < argv.length; i++) { if (VALUED.has(argv[i])) { i++; continue; } if (!argv[i].startsWith('--')) pos.push(argv[i]); }
  const pieceDir = path.resolve(pos[0] || '.');
  const over = {}; if (opt('format')) over.format = opt('format'); if (opt('seed')) over.seed = Number(opt('seed'));
  const plan = await buildPlan(pieceDir, over), planFile = writePlan(pieceDir, plan);
  if (cmd === 'still') {
    const spec = String(pos[1] || 'auto');
    const times = spec === 'auto' ? [0.3, plan.hits[0].t + 0.05, ...[0.25, 0.5, 0.75].map((u) => +(plan.hits[0].t + u * (plan.hits[plan.hits.length - 1].t - plan.hits[0].t)).toFixed(2)), plan.hits[plan.hits.length - 1].t + 0.1, plan.duration - 0.1] : spec.split(',').map(Number);
    const out = path.resolve(pos[2] || path.join(pieceDir, 'renders', `look-${plan.format.replace(':', 'x')}.png`));
    fs.mkdirSync(path.dirname(out), { recursive: true });
    await stills(pieceDir, plan, planFile, times, out, { scale: Number(opt('scale', '0.3')), cols: Number(opt('cols', '0')) });
    console.log('wrote', out);
  } else if (cmd === 'export') {
    const out = pos[1] ? path.resolve(pos[1]) : null;
    await exportVideo(pieceDir, plan, planFile, out, { workers: Number(opt('workers', '3')), keepFrames: argv.includes('--keep-frames') });
  } else {
    console.log('usage: node tools/render.mjs still|export <piece> ...');
  }
}

