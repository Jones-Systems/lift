// The onboarding's colour, type and sizes. All of it is the app's own (Open Mat 3D): paper, pine ink, one green action and
// the light tints of its colour worlds behind your words. "Easier to see" darkens lines and enlarges text, nothing else.
import { t } from '../../variants/a/theme';
import { k, skin, worldPalette } from '../../variants/d/tokens';
import type { Slot } from './told';

export type Look = 'standard' | 'clear';
export type TalkPalette = Readonly<{
  table: string; tableDeep: string; ink: string; soft: string; action: string; actionPressed: string; onAction: string; chip: string; chipPressed: string; chipLine: string; line: string; paper: string; blank: string;
  carefulFill: string; carefulInk: string; scrim: string; focus: string;
}>;
const standard: TalkPalette = {
  table: skin.panel, tableDeep: '#fdf3dd', ink: skin.ink, soft: skin.soft, action: skin.action, actionPressed: skin.actionLip, onAction: skin.onAction, chip: skin.quiet, chipPressed: skin.quietLip, chipLine: '#7a988d', line: skin.line, paper: '#ffffff', blank: skin.action,
  carefulFill: '#fff0e4', carefulInk: '#7f3a16', scrim: skin.scrim, focus: '#315977',
};
const clear: TalkPalette = { ...standard, ink: '#0c2622', soft: '#24433d', action: '#064838', actionPressed: '#03301f', chipLine: '#3f6359', line: '#70867e', blank: '#064838', carefulInk: '#5c2508' };
export const talkPalette: Readonly<Record<Look, TalkPalette>> = { standard, clear };

/** Behind the words you said, grouped by what they are about: why, you, when, where, care. Never the only sign of meaning. */
const tone = { why: worldPalette.sun.sky[0], you: worldPalette.leaf.sky[0], when: worldPalette.aqua.sky[0], where: worldPalette.sky.sky[0], care: worldPalette.coral.sky[0] } as const;
export const topicColor: Readonly<Record<Slot, string>> = {
  name: tone.you, goal: tone.why, experience: tone.you, age: tone.you, height: tone.you, weight: tone.you, days: tone.when, minutes: tone.when, remind: tone.when,
  place: tone.where, gear: tone.where, 'gear-home': tone.where, 'gear-gym': tone.where, 'gear-outdoors': tone.where, care: tone.care, limits: tone.care,
};

const role = (from: keyof typeof t.type, cap: number) => { const { fontFamily, fontSize, lineHeight, letterSpacing } = t.type[from]; return { fontFamily, fontSize, lineHeight, letterSpacing, cap }; };
export const talkType = {
  hero: role('pageTitle', 1.35), ask: role('sectionTitle', 1.45), title: { ...role('sectionTitle', 1.5), fontSize: 20, lineHeight: 26 }, said: { ...role('bodyStrong', 2), fontSize: 19, lineHeight: 30 },
  body: role('body', 2), strong: role('bodyStrong', 2), small: role('meta', 2), smallStrong: { ...role('meta', 2), fontFamily: t.type.bodyStrong.fontFamily }, button: role('button', 1.7), number: role('value', 1.35),
} as const;
export type TalkTypeRole = keyof typeof talkType;
export const talkFont = { strong: t.type.bodyStrong.fontFamily } as const;
/** "Easier to see" multiplies text by this on top of any system or preview size. */
export const CLEAR_SCALE = 1.18;

export const talkSpace = { hair: t.space.s2, xs: t.space.s4, sm: t.space.s8, md: t.space.s12, lg: t.space.s16, xl: t.space.s20, xxl: t.space.s24 + t.space.s4 } as const;
export const talkStroke = { hair: 1, strong: k.hair, bold: 2 } as const;
export const talkLayout = {
  gutter: k.gutter, maxWidth: 560, target: k.target, chipHeight: k.target, mic: 58, buttonHeight: k.button, lip: k.lip, dot: 28, box: 20, icon: 18, iconTick: 14, sheetMax: '88%',
  /** Widths as shares of the row; the room seven day names need at the usual text size; the official sign-in buttons. */
  full: '100%', word: 44, wordTalk: 40, dayRoom: 330, letter: 9.4, fade: 28, signIn: { width: 321, ratio: 5.95 }, standing: 118, stage: 0.36, stageLeast: 250,
  ruler: 76, rulerGap: 10, tickTall: 30, tickShort: 16, needle: 42, needleWide: 4, rulerLabel: 16, wave: 56, waveLeast: 1.5, frame: 358, dayWord: 13,
  /** Type inside a fixed circle never grows. */ num: { fontSize: 15, lineHeight: 20 },
  radius: { look: t.radius.message, chip: k.radius, button: k.radius, sheet: t.radius.sheet, word: 6, tile: t.radius.rest },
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
  face: '-apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, sans-serif', body: 17, sub: 15, foot: 13, title: 28, most: 1.7, leading: 1.3,
  radius: 12, cardRadius: 10, appRadius: 14, app: 60, heart: 34, row: 48, edge: 16, small: 8, near: 6, gap: 20, far: 40, trackWide: 51, trackHigh: 31, trackPad: 2, knob: 27, knobOn: 20, tuck: -14, tiny: 4,
} as const;
