// Page runtime: loads the plan, the font and the preset's drawer, then exposes
//   window.renderFrame(t)  draw the frame at time t (seconds) on #c
//   window.probe(t)        positions of the moving things at time t (for the timing check)
//   window.textBoxes(t)    boxes of every piece of text on screen (for the safe-zone check)
const q = new URLSearchParams(location.search);
const plan = await (await fetch(q.get('plan'))).json();
const canvas = document.getElementById('c');
const ps = plan.previewScale || 1; // previews render at a smaller size with the same layout
canvas.width = Math.round(plan.W * ps); canvas.height = Math.round(plan.H * ps);
await Promise.all([document.fonts.load('700 60px Fredoka'), document.fonts.load('500 40px Fredoka')]);
const mod = plan.preset === 'neon-stairs' ? await import('./draw/stairs.js') : plan.preset === 'studio-drop' ? await import('./draw/drop.js') : await import('./draw/grid.js');
const ctx = canvas.getContext('2d', { alpha: false, willReadFrequently: q.get('read') === '1' });
if (ps !== 1) { const set = ctx.setTransform.bind(ctx); ctx.setTransform = (a, b, c, d, e, f) => set(a * ps, b * ps, c * ps, d * ps, e * ps, f * ps); }
const R = mod.create(plan, ctx);
window.PLAN = { preset: plan.preset, W: plan.W, H: plan.H, fps: plan.fps, frames: plan.frames, duration: plan.duration, hash: plan.hash, hits: plan.hits.length };
window.renderFrame = (t) => R.frame(t);
window.probe = (t) => R.probe(t);
window.textBoxes = (t) => R.textBoxes(t);
window.READY = true;
