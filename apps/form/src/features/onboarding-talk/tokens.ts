// The onboarding's color, type and sizes: all of it the app's own. "Easier to see" is the app's own clear palette and
// larger text, so what someone previews here is what the whole app keeps.
import { t } from '../../variants/a/theme';
import { palettes, size, textScale, type Palette } from '../../whole/look';
import type { Slot } from './told';

export type Look = 'standard' | 'clear';
export type TalkPalette = Readonly<{
  table: string; tableDeep: string; ink: string; soft: string; action: string; actionPressed: string; onAction: string; chip: string; chipPressed: string; chipLine: string; line: string; paper: string; blank: string; picked: string;
  carefulFill: string; carefulInk: string; scrim: string; focus: string;
}>;
const from = (c: Palette): TalkPalette => ({
  table: c.page, tableDeep: c.stage, ink: c.ink, soft: c.soft, action: c.action, actionPressed: c.actionDown, onAction: c.onAction, chip: c.quiet, chipPressed: c.quietDown, chipLine: c.soft, line: c.line, paper: c.panel, blank: c.action, picked: c.chosen,
  carefulFill: c.careSoft, carefulInk: c.care, scrim: c.scrim, focus: c.action,
});
export const talkPalette: Readonly<Record<Look, TalkPalette>> = { standard: from(palettes.day), clear: from(palettes.clear) };

/** Behind the words you said. What needs care has the app's care tint. Never the only sign of meaning. */
const said = palettes.day.stageDeep, care = palettes.day.careSoft;
export const topicColor: Readonly<Record<Slot, string>> = {
  name: said, goal: said, experience: said, age: said, height: said, weight: said, days: said, minutes: said, remind: said, place: said, gear: said, 'gear-home': said, 'gear-gym': said, 'gear-outdoors': said, care, limits: care,
};

const role = (from: keyof typeof t.type, cap: number) => { const { fontFamily, fontSize, lineHeight, letterSpacing } = t.type[from]; return { fontFamily, fontSize, lineHeight, letterSpacing, cap }; };
export const talkType = {
  hero: role('pageTitle', 1.35), ask: role('sectionTitle', 1.45), title: { ...role('sectionTitle', 1.5), fontSize: 20, lineHeight: 26 }, said: { ...role('bodyStrong', 2), fontSize: 19, lineHeight: 30 },
  body: role('body', 2), strong: role('bodyStrong', 2), small: role('meta', 2), smallStrong: { ...role('meta', 2), fontFamily: t.type.bodyStrong.fontFamily }, button: role('button', 1.7), number: role('value', 1.35),
} as const;
export type TalkTypeRole = keyof typeof talkType;
export const talkFont = { strong: t.type.bodyStrong.fontFamily } as const;
/** "Easier to see" multiplies text by this on top of any system or preview size. */
export const CLEAR_SCALE = textScale.large;

export const talkSpace = { hair: t.space.s2, xs: t.space.s4, sm: t.space.s8, md: t.space.s12, lg: t.space.s16, xl: t.space.s20, xxl: t.space.s24 + t.space.s4 } as const;
export const talkStroke = { hair: 1, strong: 1.5, bold: 2 } as const;
export const talkLayout = {
  gutter: size.gutter, maxWidth: 560, target: size.target, chipHeight: size.target, mic: 58, buttonHeight: size.button, dot: 28, pic: size.thumb, picSmall: size.step, box: 20, icon: 18, iconTick: 14, sheetMax: '88%',
  /** Widths as shares of the row; the room seven day names need at the usual text size; the official sign-in buttons. */
  full: '100%', word: 44, wordTalk: 40, dayRoom: 330, letter: 9.4, fade: 28, signIn: { width: 321, ratio: 5.95 }, standing: 118, stage: 0.36, stageLeast: 250,
  ruler: 76, rulerGap: 10, tickTall: 30, tickShort: 16, needle: 42, needleWide: 4, rulerLabel: 16, wave: 56, waveLeast: 1.5, frame: 358, dayWord: 13,
  /** Type inside a fixed circle never grows. */ num: { fontSize: 15, lineHeight: 20 },
  radius: { look: size.card, chip: size.chip, button: size.radius, sheet: size.radius, word: 6, tile: size.card },
} as const;

/** Words travel, land and get underlined. Nothing waits for it. */
export const talkMotion = {
  /** Per-word step as a question arrives, and the longest any line may take to finish. */
  wordStep: 34, lineMax: 420, wordIn: 180,
  flight: 420, planStep: 110, drop: 10, underline: 320, chipIn: 220, chipStep: 26, rise: { stiffness: 150, damping: 23, mass: 1 }, tick: 60, show: 900, showFirst: 500,
  /** Things come to rest without a bounce. */
  land: { stiffness: 260, damping: 32, mass: 1 }, calm: 120,
} as const;

/** Apple's own colours and sizes, copied as they are. They belong to the picture of Apple's screen only. */
export const appleSheet = {
  page: '#F2F2F7', card: '#FFFFFF', ink: '#000000', soft: '#6C6C70', blue: '#007AFF', off: '#8E8E93', line: '#C6C6C8', green: '#34C759', track: '#E9E9EA', pink: '#FF2D55', shade: 'rgba(0,0,0,0.4)', note: '#FFE8A3', shadow: '0 2px 4px rgba(0,0,0,0.2)',
  face: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", Arial, sans-serif', body: 17, sub: 15, foot: 13, title: 28, most: 1.7, leading: 1.3,
  radius: 12, cardRadius: 10, appRadius: 14, app: 60, heart: 34, row: 48, edge: 16, small: 8, near: 6, gap: 20, far: 40, trackWide: 51, trackHigh: 31, trackPad: 2, knob: 27, knobOn: 20, tuck: -14, tiny: 4,
} as const;
