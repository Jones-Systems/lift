// Exact sizes of reporting a problem in place.
import { L } from '../../../variants/a/theme';

const SLOT = 44;
export const sizes = {
  /** How far the app moves down to make room for the bar. The rest of the bar lies over the empty strip behind the clock. */ slot: SLOT, bar: L.viewport.safeTop + SLOT, barRow: 48,
  /** The strip behind the clock while a screen is held, and the edge around it. */ band: 56, edge: 4, corner: 26, thick: 30,
  ring: 3, ringOut: 4, round: 12, badge: 26, eye: { width: 34, height: 34, borderRadius: 17 }, eyeRoom: 26, /** Narrower than this, a covered video shows only its icon. */ filmWords: 200, patch: 16, free: 76, thin: { borderWidth: 2 }, glow: { borderWidth: 3, borderRadius: 12 }, hint: { borderWidth: 1, borderRadius: 10 },
  grab: { height: 26 }, grabLine: { width: 40, height: 5, borderRadius: 3 }, most: 0.76, half: 0.56, drag: 36, lifted: { shadowOpacity: 0.16, shadowRadius: 24, shadowOffset: { width: 0, height: 0 }, elevation: 12 },
  unseen: { width: 1, height: 1, opacity: 0.01 }, number: { width: 28, height: 28, borderRadius: 14 }, corners: 48, sentPicture: { width: 132 }, words: { minHeight: 96 },
} as const;
/** Small places say less above this text size. */
export const WORDY = 1.3;
