// The three design versions. Paper, lettering, corners and the calm tone shift; the accent and the person stay Form's.
import { PAPER, type Look } from './kit';

/** Pale sage from edge to edge, with larger words, and numbers that have no area round them. */
export const SAGE: Look = { ...PAPER, room: '#DDE8E0', tint: '#CBDBD1', soft: '#3D5A53', calm: '#CBDBD1', calmTint: '#B7CBBF', bare: true };
/** Cool white, with the old-style letters of a printed page. */
export const WHITE: Look = { ...PAPER, room: '#FAFBF9', tint: '#EBF0EC', calm: '#E1EAE5', calmTint: '#CCDAD2', serif: 'Lq2EBGaramond500', serifStrong: 'Lq2EBGaramond500', round: 12 };
/** Warm stone, sturdier letters and a paper sheet that lies over the picture. */
export const STONE: Look = { ...PAPER, room: '#F4EEE2', tint: '#E8DFCD', calm: '#E3D9C6', calmTint: '#D3C6AE', calmSoft: '#50564A', serif: 'Lq2SourceSerif600', serifStrong: 'Lq2SourceSerif600', round: 20 };
