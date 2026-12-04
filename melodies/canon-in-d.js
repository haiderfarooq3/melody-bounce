// Canon in D, Johann Pachelbel, written around 1680-1706. Public domain (he died in 1706).
// The bass line and the first violin's first entries, written out by hand; checked against the
// public-domain engraving on Wikipedia. The pads follow its D A Bm F#m G D G A chords.
const bar1 = '(D3 F#3 A3):4 (A2 E3 A3) (B2 D3 F#3) (F#2 C#3 F#3)';
const bar2 = '(G2 B2 D3):4 (D2 F#3 A3) (G2 B2 D3) (A2 C#3 E3)';
export default {
  id: 'canon-in-d', title: 'Canon in D', composer: 'Johann Pachelbel', year: 1690, died: 1706,
  meter: '4/4', bpm: 80, key: 'D major',
  melody: `F#5:4 E5 D5 C#5 | B4 A4 B4 C#5 | D5 C#5 B4 A4 | G4 F#4 G4 E4 |
           D4:8 F#4 A4 G4 F#4 D4 F#4 E4 | D4 B3 D4 A4 G4 B4 A4 G4 |
           F#4 D4 E4 C#5 D5 F#5 A5 A4 | B4 G4 A4 F#4 D4 D5 D5:8. C#5:16 | D5:1 |`,
  accomp: `${bar1} | ${bar2} | ${bar1} | ${bar2} | ${bar1} | ${bar2} | ${bar1} | ${bar2} | (D2 A2 D3 F#3):1 |`,
};
