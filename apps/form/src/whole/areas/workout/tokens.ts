// Exact sizes of the workout. `grown` keeps a size of our own in step with the text size someone chose.
import type { TextStyle } from 'react-native';

/** How cues are read until someone changes it. */
export const spokenStart = { pace: 'normal' as 'slow' | 'normal' | 'quick', gap: 4, again: false };
export const sizes = {
  mini: 116, miniShort: 84, /** The words under the square while the person is large. */ side: 128, sideShort: 146, offer: 52, head: { minHeight: 116 },
  cue: { fontSize: 22, lineHeight: 28 }, cueMany: { fontSize: 19, lineHeight: 25 }, number: { fontSize: 38, lineHeight: 42 }, /** Longer numbers step down so they always show in full: two digits, three, four or more. */ digits: [38, 32, 25], digitsNarrow: [34, 24, 18], clock: { fontSize: 64, lineHeight: 68 }, clockShort: { fontSize: 44, lineHeight: 46 },
  peekLine: { height: 4, borderRadius: 2 }, pause: { gap: 4 }, pauseBar: { width: 5, height: 18, borderRadius: 2 },
  trail: { height: 8, borderRadius: 4, gap: 2 }, chip: { minWidth: 92 }, chipShort: { minWidth: 72 }, chipGap: 2, dial: 52, dialShort: 44,
  wave: { height: 20, width: 26, gap: 3 }, waveBar: { width: 3, borderRadius: 2 }, level: { opacity: 0.55 },
  tick: { width: 2, borderRadius: 1, short: 18, tall: 34 }, ruler: { height: 76, step: 12, needle: 52, needleWide: 4 }, big: { fontSize: 72, lineHeight: 78 },
  total: { fontSize: 76, lineHeight: 82 }, person: { width: '52%', height: 250, right: -28, top: 0 }, words: { width: '64%' }, plate: { height: 15, borderRadius: 8 }, plates: { gap: 4 }, drop: 46, pic: 44,
  restDial: { minWidth: '58%' }, personShort: { height: 180 }, wordsShort: { minHeight: 72 }, wordsTall: { minHeight: 110 }, bare: { backgroundColor: 'transparent' },
  spark: { width: 6, borderRadius: 3, left: -3 }, sparks: { left: 90, top: 42 },
  tile: { minWidth: '47%' }, faint: { opacity: 0.55 }, count: { width: 30, height: 30, borderRadius: 15 },
} as const;
/** Above this text size, small places say less. */
export const WORDY = 1.15;
/** The largest a size of our own grows to. */
const MOST = 1.5;
export const grown = (type: { fontSize: number; lineHeight: number }, scale: number): TextStyle => { const by = Math.min(scale, MOST); return { fontSize: type.fontSize * by, lineHeight: type.lineHeight * by }; };
