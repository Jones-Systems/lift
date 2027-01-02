// Exact sizes of this version. Words are read from two metres away, so they are far larger than in the rest of the app.
import type { TextStyle } from 'react-native';

type Type = { fontSize: number; lineHeight: number; letterSpacing?: number };
export const type = {
  /** One short line. */ head: { fontSize: 44, lineHeight: 46, letterSpacing: -1.5 }, headShort: { fontSize: 34, lineHeight: 36, letterSpacing: -1 },
  /** A whole sentence. */ said: { fontSize: 34, lineHeight: 38, letterSpacing: -1 }, saidShort: { fontSize: 27, lineHeight: 30, letterSpacing: -0.7 },
  more: { fontSize: 21, lineHeight: 27 }, moreShort: { fontSize: 18, lineHeight: 23 }, kicker: { fontSize: 19, lineHeight: 24 },
  /** The count, seen from across a room. */ count: { fontSize: 190, lineHeight: 176, letterSpacing: -9 }, countShort: { fontSize: 118, lineHeight: 112, letterSpacing: -5 },
  /** A number someone sets. */ set: { fontSize: 92, lineHeight: 92, letterSpacing: -4 }, setShort: { fontSize: 64, lineHeight: 66, letterSpacing: -2.5 },
  end: { fontSize: 28, lineHeight: 32, letterSpacing: -0.6 }, pick: { fontSize: 20, lineHeight: 25, letterSpacing: -0.3 }, side: { fontSize: 20, lineHeight: 24, letterSpacing: -0.3 },
} as const satisfies Record<string, Type>;
/** How much each grows with someone's text size. What is already very large grows least, so it still fits. */
const MOST: Record<keyof typeof type, number> = { head: 1.16, headShort: 1.14, said: 1.2, saidShort: 1.2, more: 1.5, moreShort: 1.4, kicker: 1.5, count: 1, countShort: 1, set: 1, setShort: 1, end: 1.3, pick: 1.55, side: 1.45 };
export const sized = (name: keyof typeof type, scale: number): TextStyle => { const by = Math.min(scale, MOST[name]), x: Type = type[name]; return { fontSize: x.fontSize * by, lineHeight: x.lineHeight * by, letterSpacing: x.letterSpacing ?? 0 }; };

export const at = {
  /** The person: as tall as this many widths, and the least room they keep. */ tall: 1.16, flat: 0.72, least: 150, leastShort: 104, leastTiny: 78, leastRoomy: 130, under: 10,
  takeRow: { flexDirection: 'row', alignItems: 'center', gap: 12 }, grow: { flex: 1 }, whole: { alignSelf: 'stretch' }, line: { height: 8, borderRadius: 4 }, lineGap: { gap: 4 }, pick: { minHeight: 60, borderRadius: 30, paddingHorizontal: 22 }, pickShort: { minHeight: 50, borderRadius: 25, paddingHorizontal: 18 },
  big: { minHeight: 92, borderRadius: 46 }, bigShort: { minHeight: 72, borderRadius: 36 }, round: { width: 60, height: 60, borderRadius: 30 }, main: { minHeight: 60, borderRadius: 30 },
  stop: { minHeight: 44, borderRadius: 22, paddingHorizontal: 18 }, door: { minHeight: 92, borderRadius: 30, paddingHorizontal: 22, paddingVertical: 16 }, tick: { width: 26, height: 26, borderRadius: 13 },
  sign: { width: 42, height: 30 }, seen: { width: 92, height: 122, borderRadius: 22 }, seenShort: { width: 70, height: 92, borderRadius: 18 }, seenPic: 92, seenPicShort: 70,
  row: { minHeight: 68 }, changeRow: { borderRadius: 26 }, soft: { shadowOpacity: 0.07, shadowRadius: 12, shadowOffset: { width: 0, height: 4 } }, pairGap: { gap: 4 }, linkRow: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 18 }, middleRow: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap' }, rowPic: 64, rule: { height: 1 }, half: { width: '50%' as const }, pairFlat: 0.62, change: { paddingLeft: 76 }, changeRoomy: { paddingLeft: 0 }, list: { paddingVertical: 14 }, extra: { borderRadius: 28, paddingHorizontal: 18, paddingVertical: 16 }, extraPic: 72, scan: { width: 2 }, nameWide: 126, side: 86, off: { opacity: 0.45 }, clear: { backgroundColor: 'transparent', shadowOpacity: 0 },
} as const;
/** How long the person takes to change, in milliseconds. */
export const time = { turnOut: 380, turnIn: 520, fade: 170, wait: 90, move: 460 } as const;

/** The Daylight colors with a little more life in them, and no gray: what waits is a clear pale green, the floor a clear soft tone. */
export const fresh = { quiet: '#dcf6e9', quietDown: '#bfead6', line: '#bfead6', stageDeep: '#8fd3b8' } as const;
/** The floor under the person. Each means one kind of check, and green everything else. */
export const floor = { moving: ['#e2f7fb', '#b5e8f0'], balance: ['#fff3d6', '#ffdf9b'], strength: ['#e3f8ee', '#b9ead2'] } as const;
/** Handle, weights, padding, frame, wood and wall, so nothing beside the person looks gray. */
export const around = ['#cdefe0', '#23514a', '#7cc8aa', '#9fdcc2', '#e0c48e', '#a9e6c9'] as const;
