// Jingle Bells, James Lord Pierpont, 1857. Public domain (he died in 1893).
// The familiar chorus twice, written out by hand in G major, with an oom-pah left hand of our own.
const G = 'G2:4 (G3 B3 D4) D3 (G3 B3 D4)', C = 'C3:4 (G3 C4 E4) G2 (G3 C4 E4)';
const A7 = 'A2:4 (G3 C#4 E4) E3 (G3 C#4 E4)', D7 = 'D3:4 (F#3 A3 C4) A2 (F#3 A3 C4)';
export default {
  id: 'jingle-bells', title: 'Jingle Bells', composer: 'James Lord Pierpont', year: 1857, died: 1893,
  meter: '4/4', bpm: 132, key: 'G major',
  melody: `B4:4 B4 B4:2 | B4:4 B4 B4:2 | B4:4 D5 G4:4. A4:8 | B4:1 |
           C5:4 C5 C5:4. C5:8 | C5:4 B4 B4 B4:8 B4 | B4:4 A4 A4 B4 | A4:2 D5:2 |
           B4:4 B4 B4:2 | B4:4 B4 B4:2 | B4:4 D5 G4:4. A4:8 | B4:1 |
           C5:4 C5 C5:4. C5:8 | C5:4 B4 B4 B4:8 B4 | D5:4 D5 C5 A4 | G4:1 |`,
  accomp: `${G} | ${G} | ${G} | ${G} | ${C} | ${G} | ${A7} | ${D7} |
           ${G} | ${G} | ${G} | ${G} | ${C} | ${G} | ${D7} | (G2 D3 G3 B3):1 |`,
};
