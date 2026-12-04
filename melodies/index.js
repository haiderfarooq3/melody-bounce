// The tune library. Every tune here is a public-domain composition (the composer died 100+ years ago,
// or it is a traditional tune), written out by hand for this skill. No recordings, MIDI files or
// modern arrangements are used. To add one: copy a file here, write the notes, register it below,
// then run `melody-bounce list` (it checks every bar).
import furElise from './fur-elise.js';
import odeToJoy from './ode-to-joy.js';
import mountainKing from './mountain-king.js';
import canonInD from './canon-in-d.js';
import silentNight from './silent-night.js';
import jingleBells from './jingle-bells.js';
import weWishYou from './we-wish-you.js';
import deckTheHalls from './deck-the-halls.js';
import greensleeves from './greensleeves.js';

export const TUNES = [furElise, odeToJoy, mountainKing, canonInD, jingleBells, weWishYou, deckTheHalls, greensleeves, silentNight];
export const byId = (id) => TUNES.find((t) => t.id === id);
