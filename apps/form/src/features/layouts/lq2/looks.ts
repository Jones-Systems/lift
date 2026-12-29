// The three design versions. Paper, lettering, corners and the calm tone shift; the accent and the person stay Form's.
import { PAPER, type Look } from './kit';

/** Paper before and after, pale sage from edge to edge during an exercise, and numbers that have no area round them. */
export const SAGE: Look = { ...PAPER, calm: '#DDE8E0', calmTint: '#C6D8CD', bare: true };
/** Cool white, with the old-style letters of a printed page. */
export const WHITE: Look = { ...PAPER, room: '#FAFBF9', tint: '#EBF0EC', calm: '#E1EAE5', calmTint: '#CCDAD2', serif: 'Lq2EBGaramond500', serifStrong: 'Lq2EBGaramond500', round: 12 };
/** Warm stone, sturdier letters and a paper sheet that lies over the picture. */
export const STONE: Look = { ...PAPER, room: '#FDFAF3', tint: '#EDE6D8', calm: '#E9E2D4', calmTint: '#D8CDB9', calmSoft: '#50564A', serif: 'Lq2SourceSerif600', serifStrong: 'Lq2SourceSerif600', round: 20 };
