// The soundtrack, synthesized from the plan in plain JavaScript (no samples, no SoundFonts):
//   - a pitched hit on every note (harp pluck, kalimba, music box or marimba), panned to where it happens
//   - the melody line itself, a soft sustained tone under the hits
//   - the accompaniment written in the tune file (bass + soft keys)
//   - a small reverb, then a safety limiter. Loudness to -14 LUFS is done with ffmpeg afterwards.
// Deterministic: same plan, same samples.
import fs from 'node:fs';
import { midiToHz } from '../engine/shared/notation.js';
import { RNG } from '../engine/shared/rng.js';

export const SR = 48000;

// partial tables: [ratio, amplitude, decay seconds at middle C] (decays shrink for higher notes)
const VOICES = {
  pluck:   { partials: [[1, 1, 1.9], [2, 0.5, 1.0], [3, 0.3, 0.6], [4, 0.17, 0.42], [5, 0.11, 0.3], [6, 0.07, 0.22], [7, 0.045, 0.17], [8, 0.03, 0.13]], attack: 0.0016, noise: 0.18, inharm: 0.00012 },
  kalimba: { partials: [[1, 1, 1.3], [2.01, 0.1, 0.4], [5.35, 0.28, 0.11], [9.6, 0.08, 0.05]], attack: 0.0012, noise: 0.12, inharm: 0 },
  musicbox:{ partials: [[1, 1, 1.6], [2, 0.32, 0.7], [3, 0.16, 0.42], [6.27, 0.2, 0.12], [17.6, 0.05, 0.03]], attack: 0.0008, noise: 0.06, inharm: 0 },
  marimba: { partials: [[1, 1, 0.75], [3.93, 0.32, 0.14], [9.2, 0.08, 0.045]], attack: 0.0025, noise: 0.08, inharm: 0 },
};

// add a decaying sine to buf (recursive oscillator, no Math.sin per sample)
function addPartial(buf, start, f, amp, tau, attack, maxLen) {
  if (f >= SR * 0.45 || amp <= 0) return;
  const w = 2 * Math.PI * f / SR, c2 = 2 * Math.cos(w), dec = Math.exp(-1 / (tau * SR));
  const n = Math.min(maxLen, Math.ceil(tau * SR * 6.9), buf.length - start), atk = Math.max(1, Math.round(attack * SR));
  let y1 = 0, y2 = -Math.sin(w), a = amp; // y[n] = sin(w n)
  for (let i = 0; i < n; i++) {
    const y = c2 * y1 - y2; y2 = y1; y1 = y;
    const env = i < atk ? 0.5 - 0.5 * Math.cos(Math.PI * i / atk) : 1;
    buf[start + i] += y2 * a * env; a *= dec;
  }
}

function hitVoice(buf, t, midi, name, gain, rng, opts = {}) {
  const V = VOICES[name] || VOICES.pluck, f0 = midiToHz(midi), start = Math.round(t * SR);
  if (start >= buf.length) return;
  const pitchScale = Math.pow(2, -(midi - 60) / 24); // higher notes ring shorter
  for (const [ratio, amp, tau] of V.partials) {
    const n = ratio; const f = f0 * n * Math.sqrt(1 + V.inharm * n * n);
    addPartial(buf, start, f, gain * amp, tau * pitchScale * (opts.ring || 1), V.attack, SR * 5);
  }
  // a short filtered noise burst for the "pick" or "mallet"
  let lp = 0; const nN = Math.round(0.006 * SR), k = 0.35;
  for (let i = 0; i < nN && start + i < buf.length; i++) { lp += k * ((rng.next() * 2 - 1) - lp); buf[start + i] += lp * gain * V.noise * (1 - i / nN) ** 2; }
}

function leadVoice(buf, t, dur, midi, gain) { // the sustained melody line
  const f = midiToHz(midi), start = Math.round(t * SR), len = Math.round((dur * 0.94 + 0.14) * SR);
  const atk = 0.022 * SR, rel = 0.12 * SR, hold = Math.max(atk, dur * 0.94 * SR);
  for (const [n, a] of [[1, 1], [2, 0.28], [3, 0.1], [4, 0.04]]) {
    const w = 2 * Math.PI * f * n / SR; let ph = 0;
    for (let i = 0; i < len && start + i < buf.length; i++) {
      const env = i < atk ? i / atk : i < hold ? 1 - 0.25 * Math.min(1, (i - atk) / (0.5 * SR)) : Math.max(0, 0.75 * (1 - (i - hold) / rel));
      // gentle vibrato (about 4 cents) that fades in after the attack
      const vib = i > 0.18 * SR ? 0.0024 * Math.sin(2 * Math.PI * 5.2 * i / SR) * Math.min(1, (i - 0.18 * SR) / (0.2 * SR)) : 0;
      ph += w * (1 + vib);
      buf[start + i] += Math.sin(ph) * a * env * gain;
    }
  }
}

function keysVoice(buf, t, dur, midi, gain) { // soft electric-piano-like chord tones
  const f = midiToHz(midi), start = Math.round(t * SR), len = Math.round((dur + 0.25) * SR), relAt = dur * SR;
  for (const [n, a, tau] of [[1, 1, 1.6], [2, 0.3, 0.8], [3, 0.08, 0.4], [4, 0.04, 0.25]]) {
    const w = 2 * Math.PI * f * n / SR, c2 = 2 * Math.cos(w), dec = Math.exp(-1 / (tau * SR));
    let y1 = 0, y2 = -Math.sin(w), amp = a * gain;
    for (let i = 0; i < len && start + i < buf.length; i++) {
      const y = c2 * y1 - y2; y2 = y1; y1 = y;
      const env = (i < 0.006 * SR ? i / (0.006 * SR) : 1) * (i > relAt ? Math.max(0, 1 - (i - relAt) / (0.22 * SR)) : 1);
      buf[start + i] += y2 * amp * env; amp *= dec;
    }
  }
}

function bassVoice(buf, t, dur, midi, gain) {
  const f = midiToHz(midi), start = Math.round(t * SR), len = Math.round((dur + 0.15) * SR), relAt = dur * SR;
  for (const [n, a] of [[1, 1], [2, 0.32], [3, 0.1]]) {
    const w = 2 * Math.PI * f * n / SR, c2 = 2 * Math.cos(w), dec = Math.exp(-1 / (1.1 * SR));
    let y1 = 0, y2 = -Math.sin(w), amp = a * gain;
    for (let i = 0; i < len && start + i < buf.length; i++) {
      const y = c2 * y1 - y2; y2 = y1; y1 = y;
      const env = (i < 0.008 * SR ? i / (0.008 * SR) : 1) * (i > relAt ? Math.max(0, 1 - (i - relAt) / (0.12 * SR)) : 1);
      buf[start + i] += y2 * amp * env; amp *= dec;
    }
  }
}

function tick(buf, t, gain, rng, kind) { // the contact sound under each hit
  const start = Math.round(t * SR);
  if (kind === 'thump') { // soft landing thud
    const w = 2 * Math.PI * 95 / SR; let ph = 0;
    for (let i = 0; i < 0.09 * SR && start + i < buf.length; i++) { ph += w * (1 + 0.8 * Math.exp(-i / (0.01 * SR))); buf[start + i] += Math.sin(ph) * gain * Math.exp(-i / (0.03 * SR)); }
  }
  let prev = 0; // bright click
  for (let i = 0; i < 0.004 * SR && start + i < buf.length; i++) { const x = rng.next() * 2 - 1; buf[start + i] += (x - prev) * 0.5 * gain * 0.6 * (1 - i / (0.004 * SR)); prev = x; }
}

// Freeverb-style reverb (Jezar's public-domain design), mono in, stereo out
function reverb(input, room = 0.7, damp = 0.35) {
  const scale = SR / 44100, combs = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617], aps = [556, 441, 341, 225];
  const fb = room * 0.28 + 0.7, d1 = damp * 0.4, d2 = 1 - d1, out = [new Float32Array(input.length), new Float32Array(input.length)];
  for (let ch = 0; ch < 2; ch++) {
    const spread = ch ? 23 : 0;
    const cb = combs.map((d) => ({ b: new Float32Array(Math.round((d + spread) * scale)), i: 0, f: 0 }));
    const ab = aps.map((d) => ({ b: new Float32Array(Math.round((d + spread) * scale)), i: 0 }));
    const o = out[ch];
    for (let n = 0; n < input.length; n++) {
      const x = input[n] * 0.015; let s = 0;
      for (const c of cb) { const y = c.b[c.i]; c.f = y * d2 + c.f * d1; c.b[c.i] = x + c.f * fb; if (++c.i >= c.b.length) c.i = 0; s += y; }
      for (const a of ab) { const bo = a.b[a.i]; const y = -s + bo; a.b[a.i] = s + bo * 0.5; if (++a.i >= a.b.length) a.i = 0; s = y; }
      o[n] = s;
    }
  }
  return out;
}

export function renderAudio(plan) {
  const len = Math.ceil((plan.duration + 0.05) * SR);
  const hitsL = new Float32Array(len), hitsR = new Float32Array(len), lead = new Float32Array(len), keys = new Float32Array(len), bass = new Float32Array(len);
  const rng = RNG(`audio:${plan.seed}`);
  const snd = plan.sound || {}, voice = snd.voice || 'pluck', stairs = plan.preset === 'neon-stairs' || plan.preset === 'studio-drop';
  // hits, panned by where they happen on screen (around the average, so the mix stays centred)
  const meanPan = plan.hits.reduce((s, h) => s + (h.pan ?? 0), 0) / plan.hits.length;
  for (let i = 0; i < plan.hits.length; i++) {
    const h = plan.hits[i], pan = Math.max(-0.4, Math.min(0.4, ((h.pan ?? 0) - meanPan) * 0.8));
    const one = new Float32Array(Math.min(len, SR * 5));
    const start = Math.round(h.t * SR);
    hitVoice(one, 0, h.midi, voice, 0.5, rng, { ring: snd.ring || 1 });
    tick(one, 0, stairs ? 0.22 : 0.16, rng, stairs ? 'thump' : 'click');
    const gl = Math.cos((pan + 1) * Math.PI / 4), gr = Math.sin((pan + 1) * Math.PI / 4);
    for (let j = 0; j < one.length && start + j < len; j++) { hitsL[start + j] += one[j] * gl; hitsR[start + j] += one[j] * gr; }
    if (snd.lead !== false) leadVoice(lead, h.t, Math.max(0.12, h.dur), h.midi, 0.085);
  }
  if (plan.sound.accomp !== false) for (const a of plan.accomp) {
    for (const m of a.midi) { if (m < 52) bassVoice(bass, a.t, a.dur, m, 0.15); else keysVoice(keys, a.t, a.dur, m, 0.075); }
  }
  // mix + reverb send
  const send = new Float32Array(len);
  for (let n = 0; n < len; n++) send[n] = (hitsL[n] + hitsR[n]) * 0.5 * 0.55 + lead[n] * 0.5 + keys[n] * 0.6 + bass[n] * 0.05;
  const [rl, rr] = reverb(send, 0.72, 0.4);
  const L = new Float32Array(len), R = new Float32Array(len);
  for (let n = 0; n < len; n++) {
    const dry = lead[n] + keys[n] * 0.9 + bass[n];
    L[n] = hitsL[n] + dry + keys[n] * 0.1 + rl[n] * 0.9;
    R[n] = hitsR[n] + dry - keys[n] * 0.1 + rr[n] * 0.9;
  }
  // fade out the tail, then a soft safety limiter
  const fade = Math.round(0.6 * SR);
  for (let n = len - fade; n < len; n++) { const g = (len - n) / fade; L[n] *= g; R[n] *= g; }
  let peak = 0; for (let n = 0; n < len; n++) peak = Math.max(peak, Math.abs(L[n]), Math.abs(R[n]));
  const pre = peak > 0 ? 0.7 / peak : 1;
  for (let n = 0; n < len; n++) { L[n] = Math.tanh(L[n] * pre * 1.1) / 1.1; R[n] = Math.tanh(R[n] * pre * 1.1) / 1.1; }
  // the hit stem (dry, mono) is kept for the onset check
  const stem = new Float32Array(len); for (let n = 0; n < len; n++) stem[n] = (hitsL[n] + hitsR[n]) * 0.5;
  return { L, R, stem, sr: SR };
}

export function writeWav(file, chans, sr = SR) { // 32-bit float WAV
  const n = chans[0].length, ch = chans.length, data = Buffer.alloc(n * ch * 4);
  for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) data.writeFloatLE(chans[c][i], (i * ch + c) * 4);
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVE', 8); h.write('fmt ', 12); h.writeUInt32LE(16, 16);
  h.writeUInt16LE(3, 20); h.writeUInt16LE(ch, 22); h.writeUInt32LE(sr, 24); h.writeUInt32LE(sr * ch * 4, 28); h.writeUInt16LE(ch * 4, 32); h.writeUInt16LE(32, 34);
  h.write('data', 36); h.writeUInt32LE(data.length, 40);
  fs.writeFileSync(file, Buffer.concat([h, data]));
}

export function readWavMono(file) { // reads 16-bit PCM or 32-bit float WAV, averages channels
  const b = fs.readFileSync(file); let p = 12, fmt = null, data = null;
  while (p + 8 <= b.length) { const id = b.toString('ascii', p, p + 4), sz = b.readUInt32LE(p + 4); if (id === 'fmt ') fmt = { tag: b.readUInt16LE(p + 8), ch: b.readUInt16LE(p + 10), sr: b.readUInt32LE(p + 12), bits: b.readUInt16LE(p + 22) }; if (id === 'data') { data = b.subarray(p + 8, p + 8 + sz); break; } p += 8 + sz + (sz & 1); }
  if (!fmt || !data) throw new Error(`can't read ${file}`);
  const bps = fmt.bits / 8, n = Math.floor(data.length / (bps * fmt.ch)), out = new Float32Array(n);
  for (let i = 0; i < n; i++) { let s = 0; for (let c = 0; c < fmt.ch; c++) { const o = (i * fmt.ch + c) * bps; s += fmt.tag === 3 ? data.readFloatLE(o) : data.readInt16LE(o) / 32768; } out[i] = s / fmt.ch; }
  return { x: out, sr: fmt.sr };
}
