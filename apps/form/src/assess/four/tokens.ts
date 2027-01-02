// Exact sizes of this version's own parts, its lettering and its two backdrops. Colors come from `useLook().c` and `daylight/shared/tokens`.
import { crisp, type Letters } from '../../daylight/shared/lettering/tokens';
import type { CheckId } from '../checks';

const S = 'SchibstedGrotesk_';
/** Quiet: one plain sans, medium weight, a little larger than usual. */
export const quiet: Letters = {
  ...crisp, display: { ...crisp.display, fontFamily: `${S}600SemiBold`, fontSize: 36, lineHeight: 41, letterSpacing: -1 }, pageTitle: { ...crisp.pageTitle, fontFamily: `${S}600SemiBold`, fontSize: 30, lineHeight: 35, letterSpacing: -0.75 },
  sectionTitle: { ...crisp.sectionTitle, fontFamily: `${S}600SemiBold`, fontSize: 21, lineHeight: 27, letterSpacing: -0.35 }, exerciseTitle: { ...crisp.exerciseTitle, fontFamily: `${S}600SemiBold` },
  stat: { ...crisp.stat, fontFamily: `${S}600SemiBold` }, value: { ...crisp.value, fontFamily: `${S}600SemiBold` }, body: { ...crisp.body, fontSize: 17, lineHeight: 25 }, button: { ...crisp.button, fontFamily: `${S}600SemiBold` },
};
/** The thin white line between two pictures. */
export const GAP = 3;
/** How much of the screen's height the pictures take. */
export const share = { tall: 0.53, mid: 0.42, midShort: 0.34, short: 0.44, roomy: 0.3, hold: 0.46, holdShort: 0.38, low: 0.36, lowShort: 0.28, lowRoomy: 0.2 } as const;
export const at = {
  pair: { gap: GAP }, halfWide: { flex: 1, minWidth: 0 }, full: { width: '100%', height: '100%' },
  round: { width: 44, height: 44, borderRadius: 22 }, top: { left: 14, right: 14 }, count: { minHeight: 32, borderRadius: 16, paddingHorizontal: 12 },
  body: { paddingTop: 20, gap: 10 }, foot: { paddingTop: 12, gap: 8 }, caption: { paddingTop: 10, paddingHorizontal: 14, gap: 1 },
  tile: { height: 132 }, tileShort: { height: 100 }, tileRow: { width: 104, height: 104 }, tileWords: { paddingTop: 8, paddingHorizontal: 8, paddingBottom: 10 }, tiles: { gap: GAP }, tickSpot: { top: 8, right: 8, width: 28, height: 28, borderRadius: 14 }, edge: { borderWidth: 3 },
  digits: { fontSize: 190, lineHeight: 190, letterSpacing: -10 }, digitsShort: { fontSize: 120, lineHeight: 122, letterSpacing: -6 }, stop: { minHeight: 84, borderRadius: 42 }, stopShort: { minHeight: 64, borderRadius: 32 },
  row: { width: 84, height: 84, borderRadius: 20 }, rowPair: { width: 124, height: 92, borderRadius: 20 }, seen: 236, seenShort: 190, seenRoomy: 200, plan: 196, step: { width: 22 }, door: { paddingHorizontal: 16, paddingTop: 14, gap: 6 }, doorButton: { paddingHorizontal: 8 },
  corner: { width: 30, height: 30 }, cornerLine: 3, cornerRound: 14, cornerIn: { top: 62, bottom: 40, left: 68, right: 68 }, cornerHalf: { top: 24, bottom: 40, left: 18, right: 18 }, ghost: { opacity: 0.28 }, unknown: { opacity: 0.34 }, dot: { width: 10, height: 10, borderRadius: 5 }, strip: { width: 176, height: 148 }, half: { borderRadius: 24 }, inset: { left: 0, right: 0, bottom: 0 }, sample: { left: 10, bottom: 8, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
} as const;
/** Where each check is worth looking at: how close, and the middle of it from the left and top, 0 to 1. Mirrored for the left. */
type Crop = { zoom: number; x: number; y: number };
export const crop: Record<CheckId, Crop> = { shoulders: { zoom: 1.2, x: 0.5, y: 0.05 }, hips: { zoom: 1.35, x: 0.4, y: 0.7 }, ankles: { zoom: 1.6, x: 0.78, y: 0.8 }, balance: { zoom: 1.35, x: 0.4, y: 0.75 }, chair: { zoom: 1.2, x: 0.5, y: 0.6 }, pushup: { zoom: 1, x: 0.5, y: 0.5 }, side: { zoom: 1, x: 0.5, y: 0.5 } };
/** The small ones to choose from show only the part that differs. */
export const closer: Partial<Record<CheckId, Crop>> = { shoulders: { zoom: 1.45, x: 0.5, y: 0.02 }, hips: { zoom: 1.7, x: 0.4, y: 0.6 }, ankles: { zoom: 2.3, x: 0.72, y: 0.98 } };
export const cropped: Crop = { zoom: 1.5, x: 0.5, y: 0 };
