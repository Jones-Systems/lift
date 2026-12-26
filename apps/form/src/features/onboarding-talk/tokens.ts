// "A talk with the coach": colour, type and geometry for this onboarding only. Colours stay in the
// family Open Mat, Harbor, Dawn and Grove share (cream paper, pine ink, emerald actions, honey light, aqua and denim),
// used here quietly, as morning light on a pale wall with a cream table between you and the coach. Each kind of
// answer has one quiet tone, so a word keeps its colour from the moment it is heard to the reason it gives in the plan.
import type { SlotId } from './model';

export type Look = 'standard' | 'clear';

export type TalkPalette = Readonly<{
  wallTop: string; wallLow: string; table: string; tableDeep: string; tableEdge: string;
  ink: string; soft: string; action: string; actionPressed: string; onAction: string;
  chip: string; chipPressed: string; chipLine: string; line: string; paper: string; blank: string;
  help: string; onHelp: string; carefulFill: string; carefulInk: string; scrim: string; focus: string;
}>;

const standard: TalkPalette = {
  wallTop: '#F8F1E2', wallLow: '#F0DDBB', table: '#FFFEFA', tableDeep: '#F6F0E2', tableEdge: '#CDB690',
  ink: '#193D38', soft: '#49665E', action: '#0B6957', actionPressed: '#084F42', onAction: '#FFFFFF',
  chip: '#FFFFFF', chipPressed: '#E6F2ED', chipLine: '#7A988D', line: '#D9E3DD', paper: '#FFFFFF', blank: '#0B6957',
  help: '#0B6957', onHelp: '#FFFFFF', carefulFill: '#FFF0E4', carefulInk: '#7F3A16', scrim: 'rgba(25,61,56,0.42)', focus: '#315977',
};

const clear: TalkPalette = {
  ...standard,
  wallTop: '#FBF7EC', wallLow: '#F4E8D0', table: '#FFFFFF', tableDeep: '#FBF4E4', tableEdge: '#7A5A2C',
  ink: '#0C2622', soft: '#24433D', action: '#064838', actionPressed: '#03301F',
  chipLine: '#3F6359', line: '#70867E', blank: '#064838', help: '#064838', carefulInk: '#5C2508', scrim: 'rgba(12,38,34,0.6)',
};

export const talkPalette: Readonly<Record<Look, TalkPalette>> = { standard, clear };

/**
 * Behind the words you said: five quiet tones, grouped by what they are about (why, you, when, where, care). Always
 * behind ink text, never the only carrier of meaning.
 */
const tone = { why: '#F2DDAE', you: '#D5E4DA', when: '#D3E3E8', where: '#EBE2C9', care: '#F1D6C6' } as const;
export const topicColor: Readonly<Record<SlotId, string>> = {
  goal: tone.why, experience: tone.you, age: tone.you, days: tone.when, minutes: tone.when, place: tone.where, gear: tone.where, care: tone.care,
};

export const talkFont = { display: 'Bricolage700', body: 'AtkinsonNext400', strong: 'AtkinsonNext600', bold: 'AtkinsonNext700' } as const;

/**
 * Every piece of text takes one of these shared styles; screens never name a typeface. Swapping the lettering (Open
 * Mat's here, or a more formal pair) means changing `talkFont` only: lines wrap and boxes grow with whatever is set.
 */
export const talkType = {
  hero: { fontFamily: talkFont.display, fontSize: 34, lineHeight: 39, letterSpacing: -0.5, cap: 1.35 },
  ask: { fontFamily: talkFont.display, fontSize: 25, lineHeight: 31, letterSpacing: -0.3, cap: 1.45 },
  title: { fontFamily: talkFont.display, fontSize: 20, lineHeight: 26, letterSpacing: -0.2, cap: 1.5 },
  said: { fontFamily: talkFont.strong, fontSize: 19, lineHeight: 30, letterSpacing: 0, cap: 2 },
  body: { fontFamily: talkFont.body, fontSize: 17, lineHeight: 24, letterSpacing: 0, cap: 2 },
  strong: { fontFamily: talkFont.strong, fontSize: 17, lineHeight: 24, letterSpacing: 0, cap: 2 },
  small: { fontFamily: talkFont.body, fontSize: 15, lineHeight: 21, letterSpacing: 0, cap: 2 },
  smallStrong: { fontFamily: talkFont.strong, fontSize: 15, lineHeight: 21, letterSpacing: 0, cap: 2 },
  button: { fontFamily: talkFont.bold, fontSize: 18, lineHeight: 24, letterSpacing: 0, cap: 1.7 },
} as const;
export type TalkTypeRole = keyof typeof talkType;

/** "Easier to see" multiplies text by this on top of any system or preview size. */
export const CLEAR_SCALE = 1.18;

export const talkSpace = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 } as const;

export const talkStroke = { hair: 1, strong: 1.5 } as const;

export const talkLayout = {
  gutter: 20, maxWidth: 560, target: 48, chipHeight: 50, mic: 60, buttonHeight: 58, helpDot: 28, thumb: 84, sheetMax: '88%',
  /** Widths as shares of the row, and the row seven day names need at the usual text size. */
  full: '100%', quarter: '23%', third: '31%', word: 44, wordTalk: 40, dayRoom: 345, letter: 9.4, feet: { standing: 0.935, lying: 0.77 }, stage: 280, headroom: 24, fade: 28, frame: 390,
  radius: { look: 24, chip: 25, button: 29, sheet: 26, word: 5, tile: 18 },
  /** Share of the screen height that belongs to the coach (the table edge), by framing. */
  horizon: { welcome: 0.6, talk: 0.3, listen: 0.36, near: 0.17, strip: 0.13, small: 0.21, floor: 0.46, floorShort: 0.3, floorLarge: 0.34, short: 0.24, plan: 0.2 },
  /** How close the camera sits for each question on a tall phone: few answers, closer coach. */
  shot: { goal: 0.31, look: 0.37, experience: 0.4, days: 0.35, minutes: 0.4, place: 0.4, care: 0.25, age: 0.33 },
} as const;

/** This design's own motion: words travel, land and get underlined; the camera moves; nothing waits for either. */
export const talkMotion = {
  /** Per-word step when the coach speaks, and the longest any line may take to finish arriving. */
  wordStep: 34, lineMax: 420, wordIn: 180,
  flight: 420, planStep: 110, drop: 10, underline: 320, chipIn: 220, chipStep: 26, camera: { stiffness: 150, damping: 23, mass: 1 },
  arrive: { wait: 420, time: 220, from: 18 },
  settle: { wait: 260, step: 120, time: 520, from: 26 },
  /** Things come to rest without a bounce. */
  land: { stiffness: 260, damping: 32, mass: 1 }, calm: 120,
} as const;
