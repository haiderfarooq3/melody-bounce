// Independent timing checks. These do not trust the planner's own numbers:
//  - grid-bounce: re-run the square as a physics simulation that only knows the start, the speed and
//    the finished walls. It bounces off whatever it actually touches. Every touch must land on its note.
//  - neon-stairs: fly each hop as a projectile (its take-off kick and gravity) over the finished steps.
//    It lands on whatever step it actually reaches first. Every landing must be its note, on its step,
//    with the feet on the step and the body clear of every step edge on the way.
//  - audio: find the attacks in the final MP4's soundtrack and match them to the notes.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { readWavMono } from './synth.mjs';

export function verifyGrid(plan) {
  const S = plan.ball, h = S / 2, T = plan.hits.map((x) => x.t), ghost = plan.ghost ?? 0;
  // a wall is solid from the moment it shows up on screen (ghost seconds before its note)
  const faces = [], born = plan.walls.map((w) => T[w.i] - ghost);
  plan.walls.forEach((w, k) => {
    faces.push({ k, ax: 'x', at: w.x0, dir: 1, lo: w.y0, hi: w.y1 }, { k, ax: 'x', at: w.x1, dir: -1, lo: w.y0, hi: w.y1 });
    faces.push({ k, ax: 'y', at: w.y0, dir: 1, lo: w.x0, hi: w.x1 }, { k, ax: 'y', at: w.y1, dir: -1, lo: w.x0, hi: w.x1 });
  });
  const track = [];
  const p0 = plan.path[0], p1 = plan.path[1];
  let t = p0.t, x = p0.x, y = p0.y;
  let vx = (p1.x - p0.x) / (p1.t - p0.t), vy = (p1.y - p0.y) / (p1.t - p0.t);
  const speed = Math.hypot(vx, vy), contacts = [];
  const tStop = T[T.length - 1] + 1.0;
  for (let guard = 0; guard < T.length * 4 + 10; guard++) {
    let best = Infinity, hitsNow = [];
    for (const f of faces) {
      const v = f.ax === 'x' ? vx : vy, pos = f.ax === 'x' ? x : y, other = f.ax === 'x' ? y : x, vo = f.ax === 'x' ? vy : vx;
      if (v * f.dir <= 0) continue; // moving away from this face
      const tau = (f.at - f.dir * h - pos) / v;
      if (tau < 1e-7 || tau > best + 1e-9 || t + tau < born[f.k] - 1e-9) continue;
      const o = other + vo * tau;
      if (o + h <= f.lo + 1e-6 || o - h >= f.hi - 1e-6) continue; // passes beside it
      if (tau < best - 1e-9) { best = tau; hitsNow = [f]; } else hitsNow.push(f);
    }
    if (best === Infinity || t + best > tStop) break;
    track.push({ t, x, y, vx, vy });
    t += best; x += vx * best; y += vy * best;
    const ax = new Set(hitsNow.map((f) => f.ax));
    contacts.push({ t, walls: [...new Set(hitsNow.map((f) => plan.walls[f.k].i))], axis: [...ax].join('') });
    if (Math.abs(t - T[T.length - 1]) < 1e-6) break; // the square stops on the last note
    if (ax.has('x')) vx = -vx; if (ax.has('y')) vy = -vy;
  }
  track.push({ t, x, y, vx: 0, vy: 0 });
  const r = compare(plan, T, contacts.map((c, i) => ({ t: c.t, ok: c.walls.length === 1 && c.walls[0] === i })), `square at ${speed.toFixed(0)} px/s`);
  // no wall may appear on top of the square
  plan.walls.forEach((w, k) => {
    const tb = born[k]; let seg = track[0]; for (const s of track) if (s.t <= tb) seg = s;
    const px = seg.x + seg.vx * (tb - seg.t), py = seg.y + seg.vy * (tb - seg.t);
    if (px + h > w.x0 + 1e-6 && px - h < w.x1 - 1e-6 && py + h > w.y0 + 1e-6 && py - h < w.y1 - 1e-6) { r.ok = false; r.problems.push(`wall of note ${w.i + 1} appears on top of the square`); }
  });
  return r;
}

export function verifyStairs(plan) {
  const T = plan.hits.map((x) => x.t), C = plan.catSize, foot = plan.footHalf ?? C * 0.22, body = C * 0.34;
  const treads = plan.treads, landings = [], bad = [];
  let clipped = 0;
  for (const hp of plan.hops) {
    const dur = hp.t1 - hp.t0, vx = (hp.x1 - hp.x0) / dur;
    let best = Infinity, bestJ = -1;
    treads.forEach((tr, j) => {
      const dy = tr.y - hp.y0, disc = hp.vy0 * hp.vy0 + 2 * hp.g * dy;
      if (disc < 0) return;
      const tau = (-hp.vy0 + Math.sqrt(disc)) / hp.g; // moving down through this step's height
      if (tau < 0.02 || tau >= best) return;
      const x = hp.x0 + vx * tau;
      if (x < tr.x0 - 1e-6 || x > tr.x1 + 1e-6) return;
      best = tau; bestJ = j;
    });
    if (bestJ < 0) { bad.push(`hop to note ${hp.to + 1} never lands`); landings.push({ t: Infinity, ok: false }); continue; }
    const tr = treads[bestJ], xl = hp.x0 + vx * best;
    const feetOn = xl - foot >= tr.x0 - 1e-6 && xl + foot <= tr.x1 + 1e-6;
    const onPlanned = Math.abs(tr.y - hp.y1) < 1e-6 && Math.abs(xl - hp.x1) < 0.5;
    if (!feetOn) bad.push(`note ${hp.to + 1}: feet hang over the step edge`);
    if (!onPlanned) bad.push(`note ${hp.to + 1}: lands on a different step than planned`);
    // step edges on the way: while the body is over an edge, the feet must be above the higher step
    for (let tau = 0; tau <= dur; tau += 0.001) {
      const x = hp.x0 + vx * tau, y = hp.y0 + hp.vy0 * tau + 0.5 * hp.g * tau * tau;
      for (let j = 1; j < treads.length; j++) {
        const R = treads[j].x0, top = Math.min(treads[j - 1].y, treads[j].y), bot = Math.max(treads[j - 1].y, treads[j].y);
        if (bot - top < 1) continue;
        if (Math.abs(x - R) < body && y > top + 0.5 && y - C * 0.9 < bot) { clipped++; bad.push(`hop to note ${hp.to + 1} clips a step edge at t=${(hp.t0 + tau).toFixed(3)}s`); tau = dur + 1; break; }
      }
    }
    landings.push({ t: hp.t0 + best, ok: feetOn && onPlanned });
  }
  const r = compare(plan, T, landings, `cats at ${plan.speed.toFixed(0)} px/s sideways`);
  r.problems.push(...bad.slice(0, 12)); r.ok = r.ok && bad.length === 0; r.clipped = clipped;
  return r;
}

function compare(plan, T, events, what) {
  const frame = 1 / plan.fps, problems = [];
  let maxErr = 0;
  for (let i = 0; i < T.length; i++) {
    const e = events[i];
    if (!e) { problems.push(`note ${i + 1} (${T[i].toFixed(3)}s): no contact`); maxErr = Infinity; continue; }
    const err = Math.abs(e.t - T[i]); maxErr = Math.max(maxErr, err);
    if (err > frame) problems.push(`note ${i + 1}: contact at ${e.t.toFixed(4)}s, note at ${T[i].toFixed(4)}s (${(err * 1000).toFixed(1)} ms off)`);
    if (!e.ok) problems.push(`note ${i + 1}: touched the wrong wall or step`);
  }
  if (events.length > T.length) problems.push(`${events.length - T.length} extra contact(s) that are not notes`);
  return { ok: problems.length === 0, notes: T.length, contacts: events.length, maxErrMs: maxErr * 1000, frameMs: frame * 1000, what, problems };
}

export function decodeMono(file) {
  const tmp = path.join(os.tmpdir(), `mb-dec-${process.pid}-${Date.now()}.wav`);
  const r = spawnSync('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-i', file, '-vn', '-ac', '1', '-ar', '48000', '-c:a', 'pcm_s16le', tmp]);
  if (r.status !== 0) return null;
  const out = readWavMono(tmp); fs.rmSync(tmp, { force: true }); return out;
}

// Each hit starts with a short broadband transient (the pick or the tap). A steep high-pass (second
// difference) makes those stand out from the ringing notes; the onset is where that energy jumps.
export function onsets(x, sr, times, win = 0.03) {
  const hop = Math.round(sr / 2000), n = Math.floor(x.length / hop), env = new Float64Array(n); // 0.5 ms steps
  for (let k = 0; k < n; k++) { let s = 0; for (let i = Math.max(2, k * hop); i < (k + 1) * hop; i++) { const d = x[i] - 2 * x[i - 1] + x[i - 2]; s += d * d; } env[k] = s / hop; }
  return times.map((t) => {
    const c = Math.round(t * 2000), w = Math.round(win * 2000); let best = -1, bk = c;
    for (let k = Math.max(8, c - w); k <= Math.min(n - 9, c + w); k++) {
      let before = 0, after = 0; for (let j = 1; j <= 6; j++) { before += env[k - j]; after += env[k + j - 1]; }
      const rise = after - before; if (rise > best) { best = rise; bk = k; }
    }
    return (bk - c) / 2000;
  });
}

// Global shift between two signals (does encoding move the audio?), found by cross-correlation.
export function shiftMs(a, b, sr, maxMs = 60) {
  const L = Math.min(a.length, b.length, sr * 20), m = Math.round(maxMs * sr / 1000), s0 = Math.round(sr * 1.0);
  let best = -Infinity, lag = 0;
  const score = (d) => { let s = 0; for (let i = s0; i < L - m; i += 4) s += a[i] * b[i + d]; return s; };
  for (let d = -m; d <= m; d += 8) { const v = score(d); if (v > best) { best = v; lag = d; } }
  for (let d = lag - 8; d <= lag + 8; d++) { const v = score(d); if (v > best) { best = v; lag = d; } }
  return lag * 1000 / sr; // > 0: b is late
}

// Attacks in the final soundtrack vs the note times, and the shift against the mix that was muxed in.
export function verifyAudio(mp4, plan, mixWav) {
  const dec = decodeMono(mp4);
  if (!dec) return { ok: false, problems: ['could not decode the audio'] };
  const times = plan.hits.map((h) => h.t).filter((t) => t < dec.x.length / dec.sr - 0.05);
  const errs = onsets(dec.x, dec.sr, times);
  const abs = errs.map(Math.abs).sort((a, b) => a - b), frame = 1 / plan.fps;
  const median = abs[Math.floor(abs.length / 2)], max = abs[abs.length - 1], late = errs.filter((e) => Math.abs(e) > frame).length;
  let shift = null;
  if (mixWav && fs.existsSync(mixWav)) { const ref = readWavMono(mixWav); shift = shiftMs(ref.x, dec.x, dec.sr); }
  const problems = [];
  if (late) problems.push(`${late} note attack(s) more than a frame from the note time`);
  if (shift != null && Math.abs(shift) > 2) problems.push(`the encoded audio is shifted ${shift.toFixed(1)} ms against the mix`);
  return { ok: problems.length === 0, notes: errs.length, medianMs: median * 1000, maxMs: max * 1000, offFrame: late, shiftMs: shift, problems };
}
