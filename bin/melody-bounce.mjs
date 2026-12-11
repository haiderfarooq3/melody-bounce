#!/usr/bin/env node
// melody-bounce: music-synced bounce Shorts drawn in code. Free and local (Node, Chromium via Playwright, ffmpeg).
//   melody-bounce doctor                                  check every dependency, print the fix for anything missing
//   melody-bounce list                                    the tunes (bar-checked) and the presets
//   melody-bounce new <piece-dir> [--preset grid-bounce|neon-stairs] [--melody fur-elise] [--seed 1] [--from <example>]
//   melody-bounce plan <piece> [--format 9:16|16:9] [--seed N]       build the geometry from the notes, print stats
//   melody-bounce still <piece> [t1,t2,..|auto] [out.png] [--format F] [--scale 0.3] [--cols N]
//   melody-bounce check <piece> [--format F] [--video file.mp4]       timing (every contact within 1 frame of its note),
//                                                         same plan twice, same frames twice, safe zones, audio onsets
//   melody-bounce audio <piece> [out.wav]                 just the soundtrack
//   melody-bounce export <piece> [out.mp4] [--format F] [--workers 3] [--preview] [--seconds N]
//                                                         MP4 (H.264 + AAC, about -14 LUFS), frame cache deleted
import { spawnSync } from 'node:child_process';
import fs from 'node:fs'; import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const SKILL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
delete process.env.NODE_PATH;
const argv = process.argv.slice(2), cmd = argv[0] || 'help', rest = argv.slice(1);
const opt = (k, d) => { const i = rest.indexOf('--' + k); return i >= 0 ? rest[i + 1] : d; };
const flag = (k) => rest.includes('--' + k);
const VALUED = new Set(['--format', '--scale', '--workers', '--cols', '--seed', '--preset', '--melody', '--from', '--video', '--seconds']);
const pos = []; for (let i = 0; i < rest.length; i++) { if (VALUED.has(rest[i])) { i++; continue; } if (!rest[i].startsWith('--')) pos.push(rest[i]); }
const imp = (p) => import(pathToFileURL(path.join(SKILL, p)).href);
const over = () => { const o = {}; if (opt('format')) o.format = opt('format'); if (opt('seed')) o.seed = Number(opt('seed')); return o; };
const need = (what) => { if (!pos[0]) { console.error(`usage: melody-bounce ${cmd} <piece-dir> ${what || ''}`); process.exit(2); } return path.resolve(pos[0]); };

switch (cmd) {
  case 'doctor': {
    let ok = true; const line = (good, what, fix) => { console.log(`  ${good ? 'ok     ' : 'MISSING'} ${what}${good ? '' : `  ->  ${fix}`}`); if (!good) ok = false; };
    console.log(`melody-bounce doctor (${SKILL})`);
    line(+process.versions.node.split('.')[0] >= 18, `node ${process.versions.node}`, 'install Node 18+');
    line(spawnSync('ffmpeg', ['-version'], { stdio: 'ignore' }).status === 0, 'ffmpeg', process.platform === 'win32' ? 'winget install Gyan.FFmpeg' : 'brew install ffmpeg / apt install ffmpeg');
    const req = createRequire(path.join(SKILL, 'package.json'));
    let pw = null; try { pw = req('playwright'); } catch {}
    line(!!pw, 'playwright (skill)', `cd "${SKILL}" && npm install`);
    line(!!pw && fs.existsSync(pw.chromium.executablePath()), 'chromium for playwright', `cd "${SKILL}" && npx playwright install chromium`);
    line(fs.existsSync(path.join(SKILL, 'engine', 'fonts', 'Fredoka-Variable.ttf')), 'font (engine/fonts/Fredoka-Variable.ttf)', 're-clone the skill');
    const { TUNES } = await imp('melodies/index.js'); const { timeTune } = await imp('engine/shared/notation.js');
    let bad = 0; for (const t of TUNES) { try { timeTune(t); } catch (e) { bad++; console.log(`           ${t.id}: ${e.message}`); } }
    line(bad === 0, `${TUNES.length} tunes pass their bar checks`, 'fix the notes above');
    console.log(ok ? 'all good' : 'fix the MISSING lines above'); process.exit(ok ? 0 : 1);
  }
  case 'list': {
    const { TUNES } = await imp('melodies/index.js'); const { timeTune, midiToName } = await imp('engine/shared/notation.js');
    const { PRESETS } = await imp('lib/plan.mjs');
    console.log('presets: ' + Object.keys(PRESETS).join(', '));
    console.log('tunes (all public domain, written out by hand):');
    for (const t of TUNES) {
      try { const r = timeTune(t), lo = Math.min(...r.melody.map((n) => n.midi)), hi = Math.max(...r.melody.map((n) => n.midi));
        console.log(`  ${t.id.padEnd(15)} ${String(r.melody.length).padStart(3)} notes ${r.end.toFixed(1).padStart(5)}s  ${midiToName(lo)}-${midiToName(hi)}  ${t.title}, ${t.composer}${t.year ? ` (${t.year})` : ''}`);
      } catch (e) { console.log(`  ${t.id.padEnd(15)} BROKEN: ${e.message}`); }
    }
    break;
  }
  case 'new': {
    const dest = need('[--preset grid-bounce|neon-stairs|studio-drop] [--melody id] [--from example]');
    if (fs.existsSync(path.join(dest, 'piece.json'))) { console.error(`${dest} already has a piece.json`); process.exit(1); }
    fs.mkdirSync(dest, { recursive: true });
    let piece;
    if (opt('from')) piece = JSON.parse(fs.readFileSync(path.join(SKILL, 'examples', opt('from'), 'piece.json'), 'utf8'));
    else piece = { preset: opt('preset', 'grid-bounce'), melody: opt('melody', 'fur-elise'), seed: Number(opt('seed', '1')), format: '9:16', title: 'Guess the song', outroText: ['Did you guess it?', 'Answer in the comments'] };
    if (opt('melody')) piece.melody = opt('melody'); if (opt('preset')) piece.preset = opt('preset'); if (opt('seed')) piece.seed = Number(opt('seed'));
    fs.writeFileSync(path.join(dest, 'piece.json'), JSON.stringify(piece, null, 2) + '\n');
    console.log(`new piece: ${dest}\n${JSON.stringify(piece, null, 2)}\nNext: melody-bounce still ${pos[0]}  then  melody-bounce check ${pos[0]}`);
    break;
  }
  case 'plan': {
    const dir = need(); const { buildPlan, writePlan } = await imp('lib/plan.mjs');
    const t0 = Date.now(), plan = await buildPlan(dir, over()), f = writePlan(dir, plan);
    console.log(`${plan.preset} | ${plan.tune.title} (${plan.tune.composer}) | ${plan.format} ${plan.W}x${plan.H} @ ${plan.fps} fps | ${plan.duration.toFixed(2)}s, ${plan.frames} frames | ${plan.hits.length} hits | seed ${plan.seed} | hash ${plan.hash} | ${Date.now() - t0} ms`);
    if (plan.preset === 'grid-bounce') console.log(`  board ${plan.board.x1}x${plan.board.y1}, square ${plan.ball}px at ${plan.speed.toFixed(0)} px/s, ${plan.walls.length} walls, ${plan.stats.forced} backtracks, ${plan.stats.corners} straight-back bounces`);
    else console.log(`  ${plan.treads.length} steps, ${plan.cats.length} cats (${plan.cats.map((c) => c.look).join(', ')}), sideways ${plan.speed.toFixed(0)} px/s`);
    console.log('  ->', f); break;
  }
  case 'still': {
    const dir = need('[times|auto] [out.png]');
    const r = spawnSync(process.execPath, [path.join(SKILL, 'tools', 'render.mjs'), 'still', dir, pos[1] || 'auto', ...(pos[2] ? [path.resolve(pos[2])] : []), ...rest.filter((a, i) => a.startsWith('--') || (i > 0 && rest[i - 1].startsWith('--') && VALUED.has(rest[i - 1])))], { stdio: 'inherit' });
    process.exit(r.status ?? 1);
  }
  case 'audio': {
    const dir = need('[out.wav]'); const { buildPlan } = await imp('lib/plan.mjs'); const { renderAudio, writeWav } = await imp('lib/synth.mjs');
    const plan = await buildPlan(dir, over()), A = renderAudio(plan), out = path.resolve(pos[1] || path.join(dir, 'renders', 'audio.wav'));
    fs.mkdirSync(path.dirname(out), { recursive: true }); writeWav(out, [A.L, A.R]); console.log('wrote', out, '(not loudness-normalised; export does that)'); break;
  }
  case 'check': {
    const dir = need('[--video file.mp4]');
    const { buildPlan, writePlan } = await imp('lib/plan.mjs'); const V = await imp('lib/verify.mjs'); const R = await imp('tools/render.mjs');
    let fail = 0; const say = (good, msg) => { console.log(`${good ? 'PASS' : 'FAIL'}  ${msg}`); if (!good) fail++; };
    const plan = await buildPlan(dir, over()), planFile = writePlan(dir, plan);
    console.log(`${plan.preset} | ${plan.tune.title} | ${plan.format} | ${plan.hits.length} notes | ${plan.duration.toFixed(2)}s | seed ${plan.seed}`);
    // 1. the same piece gives the same plan, here and in a fresh process
    const again = await buildPlan(dir, over());
    const child = spawnSync(process.execPath, ['--input-type=module', '-e', `const m = await import(${JSON.stringify(pathToFileURL(path.join(SKILL, 'lib', 'plan.mjs')).href)}); const p = await m.buildPlan(${JSON.stringify(dir)}, ${JSON.stringify(over())}); console.log(p.hash);`], { encoding: 'utf8' });
    say(again.hash === plan.hash && child.stdout.trim() === plan.hash, `deterministic plan: hash ${plan.hash} (same in a fresh process: ${child.stdout.trim() === plan.hash})`);
    // 2. physics re-simulation over the finished geometry
    const sim = plan.preset === 'grid-bounce' ? V.verifyGrid(plan) : V.verifyStairs(plan);
    say(sim.ok, `timing: ${sim.contacts} contacts for ${sim.notes} notes (${sim.what}); worst contact ${sim.maxErrMs.toFixed(4)} ms from its note (limit: 1 frame = ${sim.frameMs.toFixed(1)} ms)`);
    for (const p of sim.problems.slice(0, 12)) console.log('      -', p);
    // 3. page-level: what is drawn at each note, safe zones, same frames twice
    const pc = await R.pageChecks(dir, plan, planFile);
    say(pc.posErr < 0.5, `frames: drawn position at every note time matches the contact point (largest gap ${pc.posErr.toFixed(3)} px)`);
    say(pc.issues.length === 0, `safe zones: text and the ${plan.preset === 'neon-stairs' ? 'hopping cat' : 'square'} clear of the Shorts UI (${pc.samples} samples)`);
    for (const p of pc.issues.slice(0, 12)) console.log('      -', p);
    say(pc.deterministic, `deterministic frames: largest block difference ${pc.worst.toFixed(3)}/255 between two fresh pages`);
    // 4. the soundtrack of a finished video
    const vid = opt('video') ? path.resolve(opt('video')) : path.join(dir, 'renders', `final-${plan.format.replace(':', 'x')}.mp4`);
    if (fs.existsSync(vid)) {
      const au = V.verifyAudio(vid, plan, path.join(dir, 'renders', `mix-${plan.format.replace(':', 'x')}.wav`));
      say(au.ok, `audio: ${au.notes} note attacks found in ${path.basename(vid)}, median ${au.medianMs?.toFixed(1)} ms, worst ${au.maxMs?.toFixed(1)} ms from the note time${au.shiftMs != null ? `, shift vs the mix ${au.shiftMs.toFixed(2)} ms` : ''}`);
      for (const p of au.problems) console.log('      -', p);
      const I = R.measureLufs(vid); say(I != null && Math.abs(I + 14) <= 1, `loudness: ${I} LUFS (target -14)`);
    } else console.log(`skip  audio onsets + loudness (no ${path.basename(vid)} yet; run export first)`);
    console.log(fail ? `${fail} check(s) failed` : 'all checks passed');
    process.exit(fail ? 1 : 0);
  }
  case 'export': {
    const dir = need('[out.mp4] [--format F] [--workers 3] [--preview] [--seconds N]');
    const { buildPlan, writePlan } = await imp('lib/plan.mjs'); const R = await imp('tools/render.mjs');
    const plan = await buildPlan(dir, over());
    if (flag('preview')) plan.previewScale = 0.5;
    if (opt('seconds')) { const s = Number(opt('seconds')); plan.frames = Math.min(plan.frames, Math.round(s * plan.fps)); plan.duration = plan.frames / plan.fps; }
    const planFile = writePlan(dir, plan);
    const out = pos[1] ? path.resolve(pos[1]) : null;
    await R.exportVideo(dir, plan, planFile, out, { workers: Number(opt('workers', '3')), keepFrames: flag('keep-frames') });
    break;
  }
  default:
    console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 13).map((l) => l.replace(/^\/\/ ?/, '')).join('\n'));
}

