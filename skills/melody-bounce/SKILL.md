---
name: "melody-bounce"
description: "Make a music-synced bounce Short where every bounce plays the next note of a tune: grid-bounce (a glowing square carves a corridor through a tiled board at 45 degrees, one wall per note, then the whole tune is revealed as a drawing) or neon-stairs (cartoon cats drawn in code hop down a glowing staircase, one landing per note, passing the tune from cat to cat). The geometry is planned from the melody so each hit lands on its note, and a check step re-simulates the physics to prove every contact is within one frame. Public-domain tunes written out note by note and synthesized locally. Free and local: Node, Chromium (Playwright), ffmpeg. 9:16 and 16:9. Use when the user asks for a 'guess the song' bounce video, a satisfying music bounce Short, cats bouncing on stairs to a melody, or this melody-bounce style."
argument-hint: "[grid-bounce | neon-stairs] [tune]"
---

# melody-bounce

You make 25-50 s Shorts where something bounces in time with a tune. Every note of the melody is one hit: the square hits a wall, or a cat lands on a step. The trick is that the geometry comes from the music. Take the note times, move at one constant speed between hits, and put each wall or step exactly where the mover is when its note sounds. The corridor (or staircase) gets built as it goes.

Everything runs through `bin/melody-bounce.mjs` in this skill folder. Call it `MB="node <this skill dir>/bin/melody-bounce.mjs"`. A piece is a folder with a `piece.json`, e.g. `<project>/pieces/<name>/piece.json`.

## 0. Setup check
`$MB doctor` checks Node, ffmpeg, Playwright + Chromium, the bundled font, and that every tune passes its bar checks.

## 1. Pick a preset and a tune
- `grid-bounce`: the "Guess the song" look. A glowing square moves at 45 degrees through a board of tiles and carves a corridor. Each wall lights up in its note's colour (low notes warm, high notes cool) and sends a ripple through the tiles. On the last note the square stops in a corner and the camera pulls back to show the whole tune drawn on the board.
- `neon-stairs`: cartoon cats (drawn in code: 8 coats such as ginger, tuxedo, calico, midnight) hop down a glowing staircase at night, one landing per note. Each step lights up as it is built just ahead of the cat. A long note makes a wide step and a high, flipping jump; lower notes drop further. At the end of each phrase the cat lands next to the next cat, who takes over on the same beat, and the cats that finished stay sitting on their steps, nodding along.
- `studio-drop`: a glossy red ball drops through a dark studio and bounces off floating instruments (xylophone keys, drums, glass tone blocks), one per landing spot, each in its note's colour with a lit top face and a shaded front so it reads as 3D. Same planner as neon-stairs with one performer and no relays (`options.catSize` = ball size, default 100). Palette `studio`, voice `marimba`. Try `zoom: 1.3`.
- `$MB list` shows the tunes. All are public domain and written out note by note: `fur-elise`, `ode-to-joy`, `mountain-king` (speeds up the whole way), `canon-in-d`, `jingle-bells`, `we-wish-you`, `deck-the-halls`, `greensleeves`, `silent-night`.

## 2. Make the piece
`$MB new <project>/pieces/<name> --preset grid-bounce --melody fur-elise --seed 4` writes `piece.json` (or `--from fur-elise-grid` / `we-wish-you-stairs` / `mountain-king-stairs` to copy an example). Fields:

```json
{
  "preset": "grid-bounce",
  "melody": "fur-elise",
  "seed": 4,
  "format": "9:16",
  "palette": "plum",
  "voice": "pluck",
  "tempo": 1.0,
  "title": "Guess the song",
  "outroText": ["Did you guess it?", "Answer in the comments"],
  "reveal": false
}
```

- `melody`: a tune id, or a path to your own tune file (see 5).
- `seed`: same tune + same seed = the same video, frame for frame. Another seed = another layout.
- `palette`: grid `plum` (default), `ember`, `mint`; stairs `midnight` (default), `aurora`, `sunset`; studio-drop `studio`.
- `voice` (the hit sound): `pluck` (harp-like, grid default), `kalimba` (stairs default), `musicbox`, `marimba`.
- `tempo`: multiplies the tune's speed (0.9 = a little slower).
- `title`: the pill at the top ("" for none). `outroText`: the end lines. `reveal: true` ends on the tune's name and composer instead (for non-guessing videos).
- Optional: `"accomp": false` (melody only), `"zoom"`, `"options": { "board": [42, 72] }` (grid board in tiles) or `"options": { "catSize": 140, "steep": 1.45 }` (stairs).

## 3. Look, check, export
- `$MB plan <piece>` builds the geometry and prints the stats (walls, steps, cats, speed, the plan hash).
- `$MB still <piece> auto look.png` renders 7 frames across the video on one sheet (or give times: `1,8.5,20`). Look at it. Things to catch: the square or a cat under the title, a cut-off ending, an empty frame.
- `$MB check <piece>` must end with `all checks passed`:
  - deterministic plan (same hash twice, and in a fresh process)
  - timing: a physics re-simulation that only knows the start, the speed and the finished walls/steps bounces off whatever it really touches. Every contact must be within 1 frame of its note (it is usually 0.0000 ms), with no extra contacts, the right wall or step each time, feet on the step and no step edge clipped.
  - frames: the drawn position at each note time matches the contact point; text and the moving square/cat stay clear of the Shorts UI; two fresh pages draw identical frames.
  - after an export: the note attacks in the MP4's soundtrack (median and worst ms from their notes), the shift between the encoded audio and the mix, and loudness (about -14 LUFS).
- `$MB export <piece> out.mp4 [--format 16:9]` renders 1080x1920 (or 1920x1080) at 30 fps, H.264 + AAC at about -14 LUFS. `--preview` renders at half size, `--seconds 12` only the start: use these for test renders. Then run `check` again so it tests the soundtrack.
- You can't hear the mix. Say so and ask the user to listen once before posting.

## 4. Sound
Synthesized in plain JavaScript at export time (no samples, no SoundFonts): a pitched hit on every note (`voice`), panned to where it happens on screen, a soft sustained tone that carries the melody line, the tune file's accompaniment (bass + soft keys), a small reverb, then ffmpeg sets loudness to -14 LUFS.

## 5. Adding a tune (copyright rules first)
- Only public-domain compositions: composers who died 100+ years ago (Beethoven, Mozart, Bach, Grieg, Tchaikovsky, Offenbach, Rossini, Vivaldi, Strauss II...) or traditional tunes. Write the notes out yourself. Never use a recording, a MIDI file, a modern arrangement, a modern song, or an anime or cartoon opening: YouTube claims or blocks those.
- Copy a file in `melodies/`, register it in `melodies/index.js`, run `$MB list`. The notation: `E5:16 D#5 | E5 D#5 E5 B4 D5 C5 | A4:8 r:16 C4 E4 A4 |` = pitch + octave (C4 = middle C), `:<len>` (1, 2, 4, 8, 16, 32, `.` dotted), the length carries over, `r` rest, `~` tie, `(C4 E4 G4):2` chord (accompaniment), `|` bar line. Every bar must add up to the time signature or `list` and `doctor` say which bar is wrong. `partial` is the pickup length; `parts` + `form` repeat sections; `bpm` can be `{ "from": 92, "to": 176 }` for a tune that speeds up.
- Check the notes against a public-domain score (Wikipedia's score snippets are a good check). A wrong note in a "guess the song" video gets noticed.

## 6. Deliver
Give the MP4 path, the still sheet, the check output (timing, audio, loudness), the tune and composer with its year, and the weakest moment. Suggested Short copy: title "Guess the song" style, the answer in a pinned comment, a line that the tune is public domain and the music is synthesized in code. Never post anywhere without the user's go-ahead.

## Gotchas
- Fast tunes need a faster square or cat; very quick notes on the stairs stay on the same step (a hop in place) because there is no room for a step edge.
- `grid-bounce` searches for a layout (seeded, with backtracking). Rarely a seed needs a retry with a bigger board; it does that on its own. If it still fails, try another `--seed`.
- Walls appear 0.42 s before their note (so you can see what's coming). A wall may sit across an old corridor the square left earlier, never across one it is still using; `check` proves it.
- Don't copy a channel's look, fonts or characters. The cats and the board here are our own.
- Windows: run from PowerShell with `node`; no Git Bash needed. `NODE_PATH` is cleared by the CLI.
