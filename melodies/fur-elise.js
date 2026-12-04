// Für Elise (Bagatelle in A minor, WoO 59), Ludwig van Beethoven, 1810. Public domain (he died in 1827).
// Written out by hand for this skill; bars 1-5 checked against the public-domain engraving on Wikipedia.
// Form: theme (1st ending), theme (2nd ending), middle part, theme.
export default {
  id: 'fur-elise', title: 'Für Elise', composer: 'Ludwig van Beethoven', year: 1810, died: 1827,
  meter: '3/8', partial: '8', bpm: 66, key: 'A minor',
  form: 'A1 A2 B A3',
  parts: {
    A1: {
      melody: `E5:16 D#5 | E5 D#5 E5 B4 D5 C5 | A4:8 r:16 C4 E4 A4 | B4:8 r:16 E4 G#4 B4 | C5:8 r:16 E4 E5 D#5 |
               E5 D#5 E5 B4 D5 C5 | A4:8 r:16 C4 E4 A4 | B4:8 r:16 E4 C5 B4 | A4:8 r:8 E5:16 D#5 |`,
      accomp: `r:8 | r:4. | A2:16 E3 A3 r:8. | E2:16 E3 G#3 r:8. | A2:16 E3 A3 r:8. |
               r:4. | A2:16 E3 A3 r:8. | E2:16 E3 G#3 r:8. | A2:16 E3 A3 r:8. |`,
    },
    A2: {
      melody: `E5:16 D#5 E5 B4 D5 C5 | A4:8 r:16 C4 E4 A4 | B4:8 r:16 E4 G#4 B4 | C5:8 r:16 E4 E5 D#5 |
               E5 D#5 E5 B4 D5 C5 | A4:8 r:16 C4 E4 A4 | B4:8 r:16 E4 C5 B4 | A4:8 r:16 B4 C5 D5 |`,
      accomp: `r:4. | A2:16 E3 A3 r:8. | E2:16 E3 G#3 r:8. | A2:16 E3 A3 r:8. |
               r:4. | A2:16 E3 A3 r:8. | E2:16 E3 G#3 r:8. | A2:16 E3 A3 r:8. |`,
    },
    B: {
      melody: `E5:8. G4:16 F5 E5 | D5:8. F4:16 E5 D5 | C5:8. E4:16 D5 C5 | B4:8 r:16 E4 E5 r |
               r E5 E6 r r D#5 | E5 r r D#5 E5 D#5 |`,
      accomp: `C3:16 G3 C4 r:8. | G2:16 G3 B3 r:8. | A2:16 E3 A3 r:8. | E2:16 E3 r:16 r:8. |
               r:4. | r:4. |`,
    },
    A3: {
      melody: `E5:16 D#5 E5 B4 D5 C5 | A4:8 r:16 C4 E4 A4 | B4:8 r:16 E4 G#4 B4 | C5:8 r:16 E4 E5 D#5 |
               E5 D#5 E5 B4 D5 C5 | A4:8 r:16 C4 E4 A4 | B4:8 r:16 E4 C5 B4 | A4:4. |`,
      accomp: `r:4. | A2:16 E3 A3 r:8. | E2:16 E3 G#3 r:8. | A2:16 E3 A3 r:8. |
               r:4. | A2:16 E3 A3 r:8. | E2:16 E3 G#3 r:8. | (A2 E3 A3):4. |`,
    },
  },
};
