// We Wish You a Merry Christmas, traditional English carol (West Country). Public domain.
// Verse, refrain, verse, written out by hand in G major, with a waltz left hand of our own.
// Checked against two printed versions (bar-by-bar letter notes and a public lead sheet).
const w = (bass, chord) => `${bass}:4 ${chord} ${chord}`;
const G = w('G2', '(G3 B3 D4)'), C = w('C3', '(G3 C4 E4)'), A = w('A2', '(A3 C#4 E4)'), D = w('D3', '(F#3 A3 D4)');
const B = w('B2', '(B3 D#4 F#4)'), Em = w('E3', '(G3 B3 E4)'), CD = '(C3 G3 E4):4 (D3 A3 F#4):2';
const verse = (last) => `G4:4 G4:8 A4 G4 F#4 | E4:4 E4 E4 | A4:4 A4:8 B4 A4 G4 | F#4:4 D4 D4 |
           B4:4 B4:8 C5 B4 A4 | G4:4 E4 D4:8 D4 | E4:4 A4 F#4 | ${last} |`;
const verseAcc = (last) => `${G} | ${C} | ${A} | ${D} | ${B} | ${Em} | ${CD} | ${last} |`;
export default {
  id: 'we-wish-you', title: 'We Wish You a Merry Christmas', composer: 'Traditional (English carol)', year: 1600, died: null,
  meter: '3/4', partial: '4', bpm: 152, key: 'G major',
  form: 'Pick V1 R V2',
  parts: {
    Pick: { melody: `D4:4 |`, accomp: `r:4 |` },
    V1: { melody: verse('G4:2 D4:4'), accomp: verseAcc(G) },
    R: {
      melody: `G4:4 G4 G4 | F#4:2 F#4:4 | G4:4 F#4 E4 | D4:2 A4:4 | B4:4 A4 G4 | D5:4 D4 D4:8 D4 | E4:4 A4 F#4 | G4:2 D4:4 |`,
      accomp: `${G} | ${D} | ${Em} | ${D} | ${G} | ${D} | ${CD} | ${G} |`,
    },
    V2: { melody: verse('G4:2.'), accomp: verseAcc('(G2 D3 G3 B3):2.') },
  },
};
