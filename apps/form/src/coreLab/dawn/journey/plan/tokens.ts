import { field } from '../tokens';

/** Sizes for the plan, edit and ready screens. */
export const p = {
  /** Pictures of an exercise in a list, from a short phone to one with room to spare. */
  still: { row: 64, small: 52, least: 52, most: 136, choice: 60 },
  /** The live person in an opened row. */
  stage: { height: 264, short: 212 },
  /** `words` is the room the longest load takes at the usual text size. */
  set: { words: 84, height: 104 },
  day: 56,
  cue: 18,
  /** Below this height a phone counts as short. */
  short: 700,
  narrow: 360,
  /** From this width a picture, a name and two controls fit side by side. */
  roomy: 380,
  /** How far the page moves before the totals follow into the header. */
  gone: 104,
  /** What the pinned buttons and the words take from the first screen. */
  ready: { dock: 124, dockShort: 124, words: 222, wordsShort: 176 },
  /** Milliseconds. */
  time: { open: 420, close: 260, slide: 420, room: 200, tint: 1700, handover: 120, settle: 80 },
  /** Room kept over the title of an opened row. */
  above: 12,
  off: 0.35,
  front: 1,
  lit: field.cool.mid,
} as const;
