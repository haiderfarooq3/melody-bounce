// Silent Night (Stille Nacht), Franz Xaver Gruber, 1818. Public domain (he died in 1863).
// The usual modern form of the tune in D major, written out by hand; checked against the
// public-domain engraving on Wikipedia. Chords: the standard I, V7 and IV.
const D = '(D2 A2 D3 F#3):2.', A7 = '(A2 E3 G3 C#4):2.', G = '(G2 D3 G3 B3):2.';
export default {
  id: 'silent-night', title: 'Silent Night', composer: 'Franz Xaver Gruber', year: 1818, died: 1863,
  meter: '6/8', bpm: 80, key: 'D major',
  melody: `A4:8. B4:16 A4:8 F#4:4. | A4:8. B4:16 A4:8 F#4:4. | E5:4 E5:8 C#5:4. | D5:4 D5:8 A4:4. |
           B4:4 B4:8 D5:8. C#5:16 B4:8 | A4:8. B4:16 A4:8 F#4:4. | B4:4 B4:8 D5:8. C#5:16 B4:8 | A4:8. B4:16 A4:8 F#4:4. |
           E5:4 E5:8 G5:8. E5:16 C#5:8 | D5:4. F#5:4 r:8 | D5:8. A4:16 F#4:8 A4:8. G4:16 E4:8 | D4:4.~ D4:4 r:8 |`,
  accomp: `${D} | ${D} | ${A7} | ${D} | ${G} | ${D} | ${G} | ${D} | ${A7} | ${D} | (D2 A2 D3 F#3):4. (A2 E3 G3 C#4):4. | ${D} |`,
};
