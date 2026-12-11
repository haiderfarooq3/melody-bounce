// Build the plan for a piece: timed notes -> geometry (walls or steps) -> camera -> plan.json.
// Pure and seeded: the same piece.json always gives the same plan, byte for byte.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import crypto from 'node:crypto';
import { timeTune, midiToName } from '../engine/shared/notation.js';
import { gridPos, catPos, camAt } from '../engine/shared/motion.js';
import { planGrid, cameraGrid } from './presets/grid-bounce.mjs';
import { planStairs, cameraStairs } from './presets/neon-stairs.mjs';
import { TUNES, byId } from '../melodies/index.js';

export const PRESETS = {
  'grid-bounce': { plan: planGrid, camera: cameraGrid, pos: gridPos, outro: 3.4, voice: 'pluck', palette: 'plum' },
  'neon-stairs': { plan: planStairs, camera: cameraStairs, outro: 3.0, voice: 'kalimba', palette: 'midnight' },
  // studio-drop: the stairs planner with one performer (a ball, no relays) and floating instruments for steps
  'studio-drop': { plan: (a) => planStairs({ ...a, opts: { catSize: 100, steep: 1.25, minPhrase: 1e9, maxPhrase: 1e9, ...a.opts } }), camera: cameraStairs, outro: 3.0, voice: 'marimba', palette: 'studio' },
};

export function readPiece(dir) {
  const f = path.join(dir, 'piece.json');
  if (!fs.existsSync(f)) throw new Error(`no piece.json in ${dir}`);
  return JSON.parse(fs.readFileSync(f, 'utf8'));
}

export async function loadTune(piece, dir) {
  const id = piece.melody || 'fur-elise';
  if (/\.m?js$/i.test(id)) { const mod = await import(pathToFileURL(path.resolve(dir, id)).href); return mod.default; }
  const t = byId(id);
  if (!t) throw new Error(`unknown melody "${id}". Known: ${TUNES.map((x) => x.id).join(', ')}`);
  return t;
}

export function sizeOf(format) {
  if (format === '16:9') return { W: 1920, H: 1080 };
  if (format === '9:16' || !format) return { W: 1080, H: 1920 };
  throw new Error(`format must be 9:16 or 16:9, not ${format}`);
}

export async function buildPlan(dir, over = {}) {
  const piece = { ...readPiece(dir), ...over };
  const preset = PRESETS[piece.preset || 'grid-bounce'];
  if (!preset) throw new Error(`unknown preset "${piece.preset}". Use: ${Object.keys(PRESETS).join(', ')}`);
  const tune = await loadTune(piece, dir);
  const format = piece.format || '9:16', { W, H } = sizeOf(format), fps = piece.fps || 30;
  const seed = piece.seed ?? 1;
  const lead = piece.lead ?? 1.7;
  const timed = timeTune(tune, { tempo: piece.tempo || 1, lead });
  // one hit per melody onset (onsets closer than 40 ms would be one hit)
  const hits = [];
  for (const n of timed.melody) { if (hits.length && n.t - hits[hits.length - 1].t < 0.04) continue; hits.push({ t: n.t, midi: n.midi, dur: n.dur, note: n.i }); }
  const lo = Math.min(...hits.map((h) => h.midi)), hi = Math.max(...hits.map((h) => h.midi));
  hits.forEach((h) => { h.u = hi > lo ? (h.midi - lo) / (hi - lo) : 0.5; h.name = midiToName(h.midi); });

  const { hits: geoHits, ...geo } = preset.plan({ hits, W, H, fps, seed, opts: { ...(piece.options || {}), ...(piece.zoom ? { zoom: piece.zoom } : {}) } });
  const allHits = hits.map((h, i) => ({ ...h, ...(geoHits ? geoHits[i] : {}) }));
  const outro = piece.outro ?? preset.outro;
  const duration = Math.max(hits[hits.length - 1].t + outro, timed.end + 1.2);
  const frames = Math.ceil(duration * fps - 1e-9);
  const plan = {
    version: 1, preset: piece.preset || 'grid-bounce', format, W, H, fps, duration: frames / fps, frames, seed,
    palette: piece.palette || preset.palette,
    tune: { id: tune.id, title: tune.title, composer: tune.composer, year: tune.year, died: tune.died, key: tune.key },
    text: {
      title: piece.title ?? 'Guess the song',
      outro: piece.outroText ?? ['Did you guess it?', 'Answer in the comments'],
      reveal: !!piece.reveal,
    },
    sound: { voice: piece.voice || preset.voice, accomp: piece.accomp ?? true, ...(piece.sound || {}) },
    hits: allHits, accomp: timed.accomp, melodyEnd: timed.end,
    ...geo,
  };
  if (piece.zoom) plan.zoom = piece.zoom;
  const ctx = { W, H, fps, frames, gridPos, catPos };
  plan.camera = preset.camera(plan, ctx);
  // stereo position of each hit = where it lands on screen
  plan.hits.forEach((h, i) => {
    const p = plan.landings ? plan.landings[i] : h, c = camAt(plan, h.t);
    h.pan = +Math.max(-0.5, Math.min(0.5, ((p.x - c.x) * c.z) / W)).toFixed(3);
  });
  plan.hash = crypto.createHash('sha256').update(JSON.stringify({ ...plan, hash: undefined })).digest('hex').slice(0, 16);
  return plan;
}

export function writePlan(dir, plan) {
  const out = path.join(dir, 'renders');
  fs.mkdirSync(out, { recursive: true });
  const f = path.join(out, `plan-${plan.format.replace(':', 'x')}.json`);
  fs.writeFileSync(f, JSON.stringify(plan));
  return f;
}
