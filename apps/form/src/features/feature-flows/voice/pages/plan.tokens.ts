// Layout values for the Plan page: a week told in words, with the workouts large and the free days light.
import { grounds, t, voice } from '../tokens';

export const plan = {
  gap: t.space.s8, headGap: t.space.s2, hair: t.space.s2, tight: t.space.s4, small: t.space.s8, medium: t.space.s12, wide: t.space.s16, section: t.space.s32, outset: 10,

  today: { radius: 30, fill: grounds.deep.raised, padding: t.space.s20, paddingCompact: t.space.s16, art: 176, artCompact: 124, artRight: -t.space.s8, room: 118, roomCompact: 84, minHeight: 156, minHeightCompact: 124 },
  planned: { paddingY: t.space.s12, art: 104, artCompact: 84, minHeight: 96, room: 104, roomCompact: 84 },
  done: { minHeight: 56, radius: 26 },
  free: { minHeight: 48, past: 36 },
  pressed: grounds.deep.raised,

  /** The opened workout is solid, so the days under it slide out from behind it. */
  open: { radius: 30, fill: '#2b4940', padding: t.space.s16, paddingCompact: t.space.s12, gap: t.space.s8, settle: 420, closeSize: 48 },
  exercise: { minHeight: 72, openHeight: 60, art: 64, artLarge: 84, artTight: 48, artEdit: 44, artEditCompact: 40, gap: t.space.s12, radius: 26, fill: grounds.deep.raised, pad: t.space.s8 },
  stage: { height: 224, heightCompact: 208, heightShort: 156, shortBelow: 720, briefBelow: 600, radius: 26, floor: [[0, voice.color.lift, 0.7], [1, voice.color.lift, 0]] as const, top: 10, bottom: 8, hint: t.space.s12 },
  cue: { dot: 5, top: 9, gap: t.space.s8 },
  set: { width: 72, widthLarge: 132, height: 58, radius: 22, gap: t.space.s8, fill: grounds.deep.raised, on: voice.color.chalk, onInk: voice.color.pine, onSoft: '#3f5a50', bleed: t.space.s2 },
  stepper: { tightBelow: 390, swapBelow: 412, height: 64, radius: 32, button: 48, pad: t.space.s8, unitTop: -t.space.s4, fill: grounds.deep.raised, press: grounds.deep.pressed },
  swap: { art: 60, minHeight: 72 },
  note: { settle: 900, minHeight: 52, radius: 26, paddingLeft: t.space.s16, paddingRight: t.space.s4 },
  askSettle: 320,
  off: voice.off,
} as const;
