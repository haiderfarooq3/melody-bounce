# Notices

melody-bounce is MIT licensed (see LICENSE). It uses, but does not include, these open source projects:

- Playwright (Apache-2.0), installed by `npm install`, drives headless Chromium, which draws every frame on a canvas.
- ffmpeg (LGPL/GPL builds), installed separately, for loudness measurement and encoding.

Bundled font, under the SIL Open Font License 1.1 (https://openfontlicense.org), with its license file in `engine/fonts/`:

- `Fredoka-Variable.ttf`: Fredoka by The Fredoka Project Authors (`Fredoka-OFL.txt`). Used for the title pill and the end lines.

Code from Haider Farooq's other skills (MIT):

- `tools/server.mjs` and the shape of `tools/render.mjs` and `bin/melody-bounce.mjs` come from pixel-spec (https://github.com/haiderfarooq3/pixel-spec).

Sound: the reverb in `lib/synth.mjs` follows the public-domain Freeverb design by Jezar at Dreampoint (comb and all-pass delay lengths), written fresh in JavaScript. Everything else in the soundtrack is synthesized from scratch at export time. No samples, SoundFonts, recordings or MIDI files are used.

Music: every tune in `melodies/` is a public-domain composition (the composer died more than 100 years ago, or it is a traditional tune), written out note by note for this skill. The accompaniments are our own simple chords. Tunes and composers: Für Elise and Ode to Joy (Ludwig van Beethoven, died 1827), In the Hall of the Mountain King (Edvard Grieg, died 1907), Canon in D (Johann Pachelbel, died 1706), Silent Night (Franz Xaver Gruber, died 1863), Jingle Bells (James Lord Pierpont, died 1893), We Wish You a Merry Christmas, Deck the Halls and Greensleeves (traditional).

Pictures: no images are used. The board, the stairs, the moon and the cats are drawn in code.
