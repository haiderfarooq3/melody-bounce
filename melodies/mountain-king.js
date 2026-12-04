// In the Hall of the Mountain King, from Peer Gynt, Edvard Grieg, 1875. Public domain (he died in 1907).
// The theme and its answer a fifth higher, written out by hand; checked against the public-domain
// engravings on Wikipedia. It speeds up the whole way through, like the original.
const A = {
  melody: `B3:8 C#4 D4 E4 F#4 D4 F#4:4 | E#4:8 C#4 E#4:4 E4:8 C4 E4:4 | B3:8 C#4 D4 E4 F#4 D4 F#4 B4 | A4 F#4 D4 F#4 A4:4 r:4 |`,
  accomp: `B2:4 F#3 B2 F#3 | B2 F#3 B2 F#3 | B2 F#3 B2 F#3 | D3 A3 D3 A3 |`,
};
const B = {
  melody: `F#4:8 G#4 A#4 B4 C#5 A#4 C#5:4 | D5:8 A#4 D5:4 C#5:8 A#4 C#5:4 | F#4:8 G#4 A#4 B4 C#5 A#4 C#5:4 | D5:8 A#4 D5:4 C#5:4 r:4 |`,
  accomp: `F#2:4 C#3 F#2 C#3 | F#2 C#3 F#2 C#3 | F#2 C#3 F#2 C#3 | F#2 C#3 F#2 r |`,
};
export default {
  id: 'mountain-king', title: 'In the Hall of the Mountain King', composer: 'Edvard Grieg', year: 1875, died: 1907,
  meter: '4/4', bpm: { from: 92, to: 176, curve: 1.35 }, key: 'B minor',
  form: 'A A B B A End',
  parts: { A, B, End: { melody: `B4:4 r:4 r:2 |`, accomp: `(B2 F#3 B3):4 r:4 r:2 |` } },
};
