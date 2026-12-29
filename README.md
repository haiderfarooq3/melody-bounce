# melody-bounce

Music-synced bounce Shorts, drawn entirely in code. Every bounce plays the next note of a tune: a glowing square carves a corridor through a tiled board and hits a wall on each note ("Guess the song"), or cartoon cats hop down a neon staircase and land on each note.

It's a free Claude Code skill. No paid APIs, no API keys, no stock footage, no samples. Everything runs on your own computer: the tunes are written out note by note from public-domain music, the sound is synthesized in JavaScript, headless Chromium draws each frame on a canvas, and ffmpeg makes the MP4.

![Frames from the two presets](docs/strip.jpg)

A short clip of both presets is in [docs/demo.mp4](docs/demo.mp4).

Demo Shorts: [neon-stairs](https://youtube.com/shorts/fApLQCBF0qE) (public from December 7, 2026) and [grid-bounce](https://youtube.com/shorts/RVrZCOvQneo) (public from December 8, 2026).

Write-up: https://haiderfarooq.dev/blog/melody-bounce-guess-the-song-shorts-in-code

## How it works

The geometry comes from the music, not the other way round.

1. Take the melody's note times (from the hand-written notes and the tempo).
2. Move at one constant speed between hits. The gap between two notes times the speed is the length of the corridor between two walls, or the width of a stair step.
3. Put each wall or step exactly where the mover is when its note sounds. The corridor or the staircase is built as it goes.
4. For the grid, a seeded search picks which way to bounce at every note (off a side wall or off a floor/ceiling), so the square stays on the board, never passes through a wall that is already there, and spreads its drawing over the board. For the stairs, lower notes drop further, long notes make wide steps and high, flipping jumps, and quick notes hop in place.
5. A check step proves it: a physics re-simulation that only knows the start, the speed and the finished walls or steps bounces off whatever it really touches, and every contact has to land within one frame of its note. In practice it is 0.0000 ms. It then finds the note attacks in the finished MP4's soundtrack and measures them too.

Same tune + same seed = the same video, frame for frame.

## What you get

- Two presets, vertical 1080x1920 or wide 1920x1080, 30 fps:
  - `grid-bounce`: a square bounces at 45 degrees through a board of tiles. Walls light up in the colour of their note (low notes warm, high notes cool) and send a ripple through the tiles. On the last note the square stops in a corner and the camera pulls back to show the whole tune as a drawing.
  - `neon-stairs`: eight cartoon cats drawn in code (ginger, tuxedo, snow, calico, smoke, midnight, cream, tabby) hop down a glowing staircase under a moon. At the end of each phrase the cat lands next to the next cat, who takes over on the same beat. The cats that finished stay sitting on their steps and nod along.
  - `studio-drop`: a glossy red ball drops through a dark studio and bounces off floating instruments (xylophone keys, drums, glass tone blocks), one per landing spot, each in its note's colour with a lit top face and a shaded front so it reads as 3D. Same planner as neon-stairs with one performer and no relays (`options.catSize` = ball size, default 100). Palette `studio`, voice `marimba`. Try `zoom: 1.3`.
- Nine public-domain tunes, each bar checked against its time signature: Für Elise, Ode to Joy, In the Hall of the Mountain King (it speeds up the whole way), Canon in D, Jingle Bells, We Wish You a Merry Christmas, Deck the Halls, Greensleeves, Silent Night.
- A soundtrack synthesized at export time: a pitched hit on every note (harp pluck, kalimba, music box or marimba) panned to where it happens on screen, a soft sustained melody line, simple accompaniment, a small reverb, about -14 LUFS.
- A "Guess the song" title, end lines ("Did you guess it?"), or the tune's name and composer at the end.
- Palettes of our own: `plum`, `ember`, `mint` for the grid and `midnight`, `aurora`, `sunset` for the stairs.

## Install

```
git clone https://github.com/haiderfarooq3/melody-bounce ~/.claude/skills/melody-bounce
cd ~/.claude/skills/melody-bounce
npm install
npx playwright install chromium
```

You also need ffmpeg on your PATH. Check it all with:

```
node ~/.claude/skills/melody-bounce/bin/melody-bounce.mjs doctor
```

## Use

In Claude Code, ask for it: "make a melody-bounce guess the song Short with Für Elise". Or by hand:

```
MB="node ~/.claude/skills/melody-bounce/bin/melody-bounce.mjs"
$MB list                                                   # the tunes and presets
$MB new pieces/elise --preset grid-bounce --melody fur-elise --seed 4
$MB still pieces/elise auto look.png                       # 7 frames across the video on one sheet
$MB export pieces/elise elise-test.mp4 --preview --seconds 12   # a quick half-size test
$MB export pieces/elise elise.mp4                          # 1080x1920, H.264 + AAC, about -14 LUFS
$MB check pieces/elise                                     # timing, determinism, safe zones, audio, loudness
```

`piece.json` is small:

```json
{ "preset": "neon-stairs", "melody": "we-wish-you", "seed": 1, "format": "9:16",
  "palette": "midnight", "voice": "kalimba", "title": "Guess the song",
  "outroText": ["Did you guess it?", "Answer in the comments"] }
```

`check` prints something like:

```
grid-bounce | Für Elise | 9:16 | 128 notes | 45.10s | seed 4
PASS  deterministic plan: hash 2235bcb6b8fd0fd5 (same in a fresh process: true)
PASS  timing: 128 contacts for 128 notes (square at 231 px/s); worst contact 0.0000 ms from its note (limit: 1 frame = 33.3 ms)
PASS  frames: drawn position at every note time matches the contact point (largest gap 0.000 px)
PASS  safe zones: text and the square clear of the Shorts UI (226 samples)
PASS  deterministic frames: largest block difference 0.162/255 between two fresh pages
PASS  audio: 128 note attacks found in grid-bounce.mp4, median 0.0 ms, worst 0.5 ms from the note time, shift vs the mix 0.00 ms
PASS  loudness: -14 LUFS (target -14)
all checks passed
```

See [SKILL.md](SKILL.md) for every option and [examples/](examples) for three ready pieces.

## Adding a tune

Copyright first: use only public-domain compositions (composers who died 100+ years ago, or traditional tunes) and write the notes out yourself. Never use recordings, MIDI files, modern arrangements, modern songs, or anime or cartoon openings. They get YouTube videos claimed or blocked.

Copy a file in `melodies/`, register it in `melodies/index.js`, and run `$MB list`:

```js
export default {
  id: 'ode-to-joy', title: 'Ode to Joy', composer: 'Ludwig van Beethoven', year: 1824, died: 1827,
  meter: '4/4', bpm: 116, key: 'G major',
  melody: `B4:4 B4 C5 D5 | D5 C5 B4 A4 | G4 G4 A4 B4 | B4:4. A4:8 A4:2 | ...`,
  accomp: `(G2 G3 B3 D4):1 | (D3 A3 D4 F#4):1 | ...`,
};
```

A note is a pitch and octave (C4 = middle C), `:4` is a quarter (`:8.` a dotted eighth), the length carries over, `r` is a rest, `~` ties, `(C4 E4 G4):2` is a chord, `|` is a bar line. If a bar doesn't add up to the time signature, `list` tells you which one.

## Tested on

- Windows 11, Intel Core i5-12500H with Iris Xe, Node 26: frames render in about 13 ms each at half size and 29-36 ms at full size with 3 workers. The 45 s grid example exports in 72 s and the 32 s stairs example in 52 s (frames, soundtrack, loudness pass and H.264 encode). A plan takes 10 ms to 3 s (the grid search), `check` 5 to 20 s.
- macOS and Linux should work the same way (canvas 2D in headless Chromium, ffmpeg); not yet tested there.

## License

MIT. See [NOTICE.md](NOTICE.md) for the open source pieces it uses, the bundled font (SIL Open Font License) and the music sources.

Want one made for your product or channel instead? [Pick a style and say what it's for](https://haiderfarooq.dev/content?style=melody-bounce#start). Or ask for [a style of your own](https://haiderfarooq.dev/content?style=own#start), as finished videos or as a skill like this one.
