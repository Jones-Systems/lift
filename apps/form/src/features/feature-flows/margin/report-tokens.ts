// Sizes and timing for Report a problem. The copied workout screen is laid out here in plain numbers, so the part that was tapped can
// travel from its place on the screen to the top of the next page without measuring anything.
import { calm } from '../calm/tokens';
import type { Light } from '../calm/Room';
import type { PartId } from './noteModel';

export const report = {
  screen: { maxWidth: 372, padding: 14, gap: 8, gapTight: 4, radius: calm.radius.screen, short: 430, minHeight: 348, credit: 44 },
  heights: {
    roomy: { head: 46, timer: 58, sets: 54, weight: 66, button: 54, minFigure: 84 },
    tight: { head: 30, timer: 48, sets: 48, weight: 48, button: 48, minFigure: 72 },
  },
  /** Height of the part once it stands alone at the top. */
  focus: { timer: 66, figure: 148, sets: 62, weight: 74, button: 58 } satisfies Record<PartId, number>,
  focusTight: { timer: 54, figure: 96, sets: 54, weight: 58, button: 52 } satisfies Record<PartId, number>,
  /** Height of the actions under the workout, until they are measured. */
  closedDock: 134,
  shortPage: 700,
  /** With little to say, the page starts lower down. */
  outcomeTop: 96,
  part: { radius: 20, paddingX: 14, outline: 2, bar: 5, barTop: 6, setGap: 8, setHeight: 34, valueGap: 6, ground: 0.88 },
  header: { minHeight: 92, minHeightShort: 76, gap: 12, closedHeight: 58 },
  words: { minHeight: 172, minHeightShort: 104, padding: 16 },
  details: { rowGap: 8 },
  path: { dot: 14, line: 2, gap: 14, minRow: 60 },
  stage: { height: 5, width: 34, gap: 5 },
  hold: { track: 4 },
  toggle: { width: 56, height: 34, knob: 26, inset: 4 },
  /** The person's own words are read back larger while they are short enough. */
  letter: { maxLength: 180, tallPage: 760 },
  motion: {
    /** The rest of the screen goes dark, and the part goes to its place. */
    dimMs: 220, settleMs: 300, focus: { stiffness: 250, damping: 31, mass: 1 },
    /** The one pass of light down the screen that shows its parts can be tapped. */
    passMs: 520, passStep: 110, passDelay: 350,
    /** A report waits this long after Send, so it can be taken back. */
    holdMs: 8000, holdStepMs: 1000,
    lineMs: 700,
  },
  opacity: { ahead: 0.45, passed: 0.75 },
} as const;

export type Rect = Readonly<{ x: number; y: number; w: number; h: number }>;
export type ScreenPlan = Readonly<{ width: number; height: number; head: Rect; parts: Readonly<Record<PartId, Rect>>; tight: boolean }>;

/** How much the copied screen's words, and the space around them, grow with the text size. */
export const growth = (fontScale: number) => Math.min(calm.pictureText, Math.max(1, fontScale));

/** Where everything sits on the copied screen for the room there is. The moving figure takes what the rest leaves. */
export function planScreen(width: number, room: number, grow = 1): ScreenPlan {
  const s = report.screen;
  const height = Math.max(room, s.minHeight * grow);
  const tight = height < s.short * grow;
  const own = tight ? report.heights.tight : report.heights.roomy;
  const h = { head: own.head * grow, timer: own.timer * grow, sets: own.sets * grow, weight: own.weight * grow, button: own.button * grow, minFigure: own.minFigure * grow };
  const gap = tight ? s.gapTight : s.gap;
  const w = width - s.padding * 2;
  const figure = Math.max(h.minFigure, height - s.padding * 2 - gap * 5 - h.head - h.timer - h.sets - h.weight - h.button);
  let y: number = s.padding;
  const next = (tall: number): Rect => { const rect = { x: s.padding, y, w, h: tall }; y += tall + gap; return rect; };
  const head = next(h.head);
  const parts = { timer: next(h.timer), figure: next(figure), sets: next(h.sets), weight: next(h.weight), button: next(h.button) };
  return { width, height: y - gap + s.padding, head, parts, tight };
}

export const LIGHT = {
  entry: { x: 0.5, y: 0.42 }, note: { x: 0.5, y: 0.2 }, review: { x: 0.32, y: 0.3 }, sending: { x: 0.62, y: 0.06, strength: 1.1 },
  sent: { x: 0.5, y: 0.24, strength: 1.3 }, failed: { x: 0.2, y: 0.1, strength: 0.55 }, offline: { x: 0.1, y: 0, strength: 0.3 }, notes: { x: 0.9, y: 0.04, strength: 0.7 }, closed: { x: 0.5, y: 0.5, strength: 0.7 },
} as const satisfies Record<string, Light>;
