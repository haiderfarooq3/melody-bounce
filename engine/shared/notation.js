// Melody notation: a small text format for writing tunes out by hand, with bar checks.
// Used in Node (planning, audio) and in the browser (nothing here touches Node APIs).
//
//   E5:16 D#5 | E5 D#5 E5 B4 D5 C5 | A4:8 r:16 C4 E4 A4 |
//
// - A note is a pitch name, an optional # or b, and an octave (C4 = middle C). A4 = 440 Hz.
// - ":<n>" sets the length: 1 whole, 2 half, 4 quarter, 8 eighth, 16, 32. Add "." for dotted.
//   The length carries over to the next notes until you change it.
// - "r" is a rest. "~" after a note ties it to the next note (one onset, lengths added).
// - "(C4 E4 G4):2" is a chord (accompaniment only).
// - "|" is a bar line. Every full bar must add up to the time signature; parse() throws if not,
//   so a wrong rhythm is caught before it reaches a video.

const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

export function pitchToMidi(name) {
  const m = /^([A-Ga-g])(##|bb|#|b)?(-?\d)$/.exec(name);
  if (!m) throw new Error(`bad pitch "${name}"`);
  const acc = { '#': 1, '##': 2, b: -1, bb: -2 }[m[2] || ''] || 0;
  return 12 * (Number(m[3]) + 1) + PC[m[1].toUpperCase()] + acc;
}
export const midiToHz = (m) => 440 * Math.pow(2, (m - 69) / 12);
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
export const midiToName = (m) => NAMES[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1);

function parseLen(code) {
  const m = /^(1|2|4|8|16|32)(\.{0,2})(t?)$/.exec(code);
  if (!m) throw new Error(`bad length ":${code}"`);
  let len = 1 / Number(m[1]);
  if (m[2] === '.') len *= 1.5;
  if (m[2] === '..') len *= 1.75;
  if (m[3]) len *= 2 / 3;
  return len;
}

const EPS = 1e-9;

// Parse one voice. Returns { events: [{ at, len, midi: [..] }], total } with `at`/`len` in whole notes.
// opts: { meter: '3/8', partial: '8' (pickup length code) | 0, name }
export function parseVoice(text, opts = {}) {
  const [num, den] = String(opts.meter || '4/4').split('/').map(Number);
  const barLen = num / den;
  const pickup = opts.partial ? parseLen(String(opts.partial)) : 0;
  const tokens = String(text).replace(/\(([^)]*)\)/g, (m, inner) => `(${inner.trim().split(/\s+/).join(',')})`).split(/\s+/).filter(Boolean);
  const events = [];
  let pos = 0, len = 1 / 4, barStart = 0, barNo = pickup ? 0 : 1, tie = null;
  const where = () => `${opts.name || 'voice'} bar ${barNo}`;
  for (const tok of tokens) {
    if (tok === '|' || tok === '||' || tok === '|.') {
      const got = pos - barStart, want = barNo === 0 && pickup ? pickup : barLen;
      if (Math.abs(got - want) > EPS) throw new Error(`${where()}: adds up to ${fmt(got)}, expected ${fmt(want)}`);
      barStart = pos; barNo++;
      continue;
    }
    const m = /^(\([^)]*\)|[A-Ga-g](?:##|bb|#|b)?-?\d|r)(?::([0-9.t]+))?(~?)$/.exec(tok);
    if (!m) throw new Error(`${where()}: can't read "${tok}"`);
    if (m[2]) len = parseLen(m[2]);
    const tied = m[3] === '~';
    if (m[1] === 'r') { if (tie) throw new Error(`${where()}: tie into a rest`); pos += len; continue; }
    const midi = m[1].startsWith('(') ? m[1].slice(1, -1).split(',').filter(Boolean).map(pitchToMidi) : [pitchToMidi(m[1])];
    if (tie) {
      if (tie.midi.join() !== midi.join()) throw new Error(`${where()}: tie between different pitches`);
      tie.len += len; pos += len; tie = tied ? tie : null; continue;
    }
    const ev = { at: pos, len, midi };
    events.push(ev); pos += len; tie = tied ? ev : null;
  }
  if (tie) throw new Error(`${opts.name || 'voice'}: tie at the very end`);
  const tail = pos - barStart;
  if (tail > EPS && tail - barLen > EPS) throw new Error(`${where()} (last): adds up to ${fmt(tail)}, more than a bar`);
  return { events, total: pos, bars: barNo - (tail > EPS ? 0 : 1) + (pickup ? 0 : 0), barLen, pickup };
}

const fmt = (x) => { for (const d of [1, 2, 4, 8, 16, 32, 64, 3, 6, 12, 24, 48]) { const n = x * d; if (Math.abs(n - Math.round(n)) < 1e-6) return `${Math.round(n)}/${d}`; } return x.toFixed(4); };

// Expand a tune's parts + form into one text per voice.
export function expandForm(tune, voice) {
  if (!tune.parts) return tune[voice] || '';
  const form = (tune.form || Object.keys(tune.parts).join(' ')).split(/\s+/).filter(Boolean);
  return form.map((p) => { const part = tune.parts[p]; if (!part) throw new Error(`${tune.id}: form names unknown part "${p}"`); return part[voice] || ''; }).join(' ');
}

// Tempo: bpm (quarter notes a minute) as a number or { from, to, curve } for a steady accelerando.
// Returns a function whole-note position -> seconds.
export function tempoMap(bpm, total, factor = 1) {
  if (typeof bpm === 'number') { const spq = 60 / (bpm * factor); return (w) => w * 4 * spq; }
  const from = bpm.from * factor, to = bpm.to * factor, curve = bpm.curve || 1, N = 4096;
  const cum = new Float64Array(N + 1);
  for (let i = 0; i < N; i++) { // integrate seconds per whole note over the piece (midpoint rule)
    const u = (i + 0.5) / N, q = from + (to - from) * Math.pow(u, curve);
    cum[i + 1] = cum[i] + (total / N) * 4 * (60 / q);
  }
  return (w) => { const x = Math.max(0, Math.min(1, w / total)) * N, i = Math.min(N - 1, Math.floor(x)), f = x - i; return cum[i] + (cum[i + 1] - cum[i]) * f + (w > total ? (w - total) * 4 * 60 / to : 0); };
}

// Turn a tune into timed notes. Returns { melody: [{ t, dur, midi, i }], accomp: [{ t, dur, midi: [] }], end }.
export function timeTune(tune, opts = {}) {
  const meter = tune.meter || '4/4';
  const mel = parseVoice(expandForm(tune, 'melody'), { meter, partial: tune.partial, name: `${tune.id} melody` });
  const accText = expandForm(tune, 'accomp');
  const acc = accText.trim() ? parseVoice(accText, { meter, partial: tune.partial, name: `${tune.id} accomp` }) : { events: [], total: 0 };
  if (acc.events.length && Math.abs(acc.total - mel.total) > 1e-6) throw new Error(`${tune.id}: accompaniment is ${fmt(acc.total)} long, melody ${fmt(mel.total)}`);
  const sec = tempoMap(tune.bpm, mel.total, opts.tempo || 1);
  const lead = opts.lead || 0;
  const melody = mel.events.map((e, i) => ({ i, t: lead + sec(e.at), dur: sec(e.at + e.len) - sec(e.at), midi: e.midi[0], at: e.at }));
  const accomp = acc.events.map((e) => ({ t: lead + sec(e.at), dur: sec(e.at + e.len) - sec(e.at), midi: e.midi, at: e.at }));
  return { melody, accomp, end: lead + sec(mel.total), wholeNotes: mel.total, bars: mel.bars };
}
