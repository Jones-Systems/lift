// Layout and motion values for the Today page, and for the small pieces it shares with Plan.
import { grounds, t, voice } from '../tokens';

export const today = {
  gap: t.space.s24, gapCompact: t.space.s16, groupGap: t.space.s32,
  hair: t.space.s2, tight: t.space.s4, small: t.space.s8, medium: t.space.s12, wide: t.space.s16,

  /** Seven days as seven tall touch areas. The chosen one stands on a light ground; today is always marked. */
  week: {
    height: 76, heightCompact: 72, radius: 24, gap: t.space.s2, pull: -t.space.s4, capLabel: 1.2, capDate: 1.25,
    mark: { width: 18, height: 4, radius: 2, box: 16, icon: 16 },
    on: voice.color.chalk, onInk: voice.color.pine, onSoft: '#3f5a50', now: voice.color.brass, onNow: '#7a5012', planned: grounds.deep.soft, done: grounds.deep.good, pressed: grounds.deep.raised,
    row: { radius: 26, paddingLeft: t.space.s16, paddingRight: t.space.s12, paddingY: t.space.s12, minHeight: 64 },
  },

  hero: { underAt: 2, underBelow: 375, gap: t.space.s4, number: { minWidth: 92, drop: -t.space.s8 }, changeGap: t.space.s12, column: t.space.s16 },

  /** Today's exercises side by side. The first is the largest, because it is the one that comes next. */
  row: {
    gap: t.space.s12, leads: [1.42, 1.2, 1], art: 1.26, artMost: 176, artPull: 0.1, textGap: t.space.s4, under: t.space.s8, height: 192,
    pairGap: t.space.s8, pairArt: 60, artLeast: 44, pairHeight: 72, listArt: 84, listHeight: 96, listGap: t.space.s4,
    dim: 0.62,
  },
  /** One small bar for each set. */
  sets: { height: 6, radius: 3, gap: 3, most: 24, wait: grounds.deep.pressed, done: voice.color.chalk, now: voice.color.brass, top: t.space.s8 },

  group: {
    bar: { height: 12, radius: 6, track: grounds.deep.raisedStrong, fill: grounds.deep.good },
    row: { minHeight: 64, gap: t.space.s12 }, mark: { width: 16, height: 6, radius: 3, gap: 3 },
    sentHeight: 48,
  },

  /** How wide a letter is before a name has been measured, room enough to measure the longest word in, and a little spare when a name has to shrink. */
  names: { em: 0.57, ruler: 900, spare: 0.97 },

  /** When to look whether something has stopped gliding, in milliseconds. */
  reveal: { first: 240, every: 80, tries: 14 },

  motion: {
    soft: voice.motion.soft, settle: voice.motion.settle,
    /** An exercise that is taken out sinks and lets go before the others close up. */
    leave: 340, head: 120, drop: 26, shrink: 0.12, enter: 40, grow: 700, growDelay: 160, faintFrom: 12, faintOver: 70,
  },
} as const;
