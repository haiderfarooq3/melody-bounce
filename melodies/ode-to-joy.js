// Ode to Joy, from Symphony No. 9, Ludwig van Beethoven, 1824. Public domain (he died in 1827).
// Melody written out by hand in G major; checked against the public-domain engraving on Wikipedia.
// The tie in bar 12 is the famous early entrance of the last line. The simple chords are our own.
const G = '(G2 G3 B3 D4)', D = '(D3 A3 D4 F#4)';
export default {
  id: 'ode-to-joy', title: 'Ode to Joy', composer: 'Ludwig van Beethoven', year: 1824, died: 1827,
  meter: '4/4', bpm: 116, key: 'G major',
  melody: `B4:4 B4 C5 D5 | D5 C5 B4 A4 | G4 G4 A4 B4 | B4:4. A4:8 A4:2 |
           B4:4 B4 C5 D5 | D5 C5 B4 A4 | G4 G4 A4 B4 | A4:4. G4:8 G4:2 |
           A4:4 A4 B4 G4 | A4 B4:8 C5 B4:4 G4 | A4 B4:8 C5 B4:4 A4 | G4 A4 D4 B4~ |
           B4:4 B4 C5 D5 | D5 C5 B4 A4 | G4 G4 A4 B4 | A4:4. G4:8 G4:2 |`,
  accomp: `${G}:1 | ${D}:1 | ${G}:1 | ${D}:1 |
           ${G}:1 | ${D}:1 | ${G}:1 | ${D}:2 ${G}:2 |
           ${D}:2 ${G}:2 | ${D}:2 ${G}:2 | ${D}:1 | ${G}:2 ${D}:2 |
           ${G}:1 | ${D}:1 | ${G}:1 | ${D}:2 ${G}:2 |`,
};
