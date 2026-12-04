// Deck the Halls, traditional Welsh tune (Nos Galan). Public domain.
// All four lines, written out by hand in G major, with a left hand of our own.
const G = 'G2:4 (G3 B3 D4) D3 (G3 B3 D4)', D7 = 'D3:4 (F#3 A3 C4) A2 (F#3 A3 C4)', GD = 'G2:4 (A3 D4 F#4) G2:2';
const line1 = `D5:4. C5:8 B4:4 A4 | G4 A4 B4 G4 | A4:8 B4 C5 A4 B4:4. A4:8 | G4:4 F#4 G4:2 |`;
const acc1 = `${G} | ${G} | ${D7} | ${GD} |`;
export default {
  id: 'deck-the-halls', title: 'Deck the Halls', composer: 'Traditional (Welsh tune)', year: 1700, died: null,
  meter: '4/4', bpm: 126, key: 'G major',
  melody: `${line1} ${line1}
           A4:4. B4:8 C5:4 A4 | B4:4. C5:8 D5:4 A4 | B4:8 C#5 D5:4 E5:8 F#5 G5:4 | F#5:4 E5 D5:2 |
           D5:4. C5:8 B4:4 A4 | G4 A4 B4 G4 | E5:8 E5 E5 E5 D5:4. C5:8 | B4:4 A4 G4:2 |`,
  accomp: `${acc1} ${acc1}
           ${D7} | ${G} | A2:4 (A3 C#4 E4) D3 (F#3 A3 D4) | D3:4 (F#3 A3 D4) A2 (F#3 A3 D4) |
           ${G} | ${G} | C3:4 (G3 C4 E4) D3 (F#3 A3 C4) | G2:4 (G3 B3 D4) (G2 D3 G3 B3):2 |`,
};
