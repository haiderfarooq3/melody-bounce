// Greensleeves, traditional English tune (also sung as the carol "What Child Is This?"). Public domain.
// Verse and chorus, written out by hand in A minor, with a waltz left hand of our own.
const w = (bass, chord) => `${bass}:4 ${chord} ${chord}`;
const Am = w('A2', '(A3 C4 E4)'), C = w('C3', '(G3 C4 E4)'), G = w('G2', '(G3 B3 D4)');
const Em = w('E3', '(G3 B3 E4)'), E = w('E2', '(G#3 B3 E4)'), end = '(A2 E3 A3 C4):2.';
export default {
  id: 'greensleeves', title: 'Greensleeves', composer: 'Traditional (English tune)', year: 1580, died: null,
  meter: '3/4', partial: '4', bpm: 150, key: 'A minor',
  melody: `A4:4 |
           C5:2 D5:4 | E5:4. F5:8 E5:4 | D5:2 B4:4 | G4:4. A4:8 B4:4 | C5:2 A4:4 | A4:4. G#4:8 A4:4 | B4:2 G#4:4 | E4:2 A4:4 |
           C5:2 D5:4 | E5:4. F5:8 E5:4 | D5:2 B4:4 | G4:4. A4:8 B4:4 | C5:4. B4:8 A4:4 | G#4:4. F#4:8 G#4:4 | A4:2. |
           G5:2. | G5:4. F#5:8 E5:4 | D5:2 B4:4 | G4:4. A4:8 B4:4 | C5:2 A4:4 | A4:4. G#4:8 A4:4 | B4:2 G#4:4 | E4:2. |
           G5:2. | G5:4. F#5:8 E5:4 | D5:2 B4:4 | G4:4. A4:8 B4:4 | C5:4. B4:8 A4:4 | G#4:4. F#4:8 G#4:4 | A4:2. |`,
  accomp: `r:4 |
           ${Am} | ${C} | ${G} | ${Em} | ${Am} | ${Am} | ${E} | ${E} |
           ${Am} | ${C} | ${G} | ${Em} | ${Am} | ${E} | ${Am} |
           ${C} | ${Em} | ${G} | ${Em} | ${Am} | ${Am} | ${E} | ${E} |
           ${C} | ${Em} | ${G} | ${Em} | ${Am} | ${E} | ${end} |`,
};
