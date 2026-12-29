// Every colour, size and typeface of the ten versions: the app's own type and controls in cool white and steel blue, deep
// blue-grey ink and one accent.
import type { Phase } from './model';

/** One full-screen colour and what stands on it. */
export type Tone = {
  bg: string; /** Reading text. */ ink: string; /** Smaller, quieter text. */ soft: string; /** The big number. */ mark: string;
  /** A surface one step off the colour, for controls. */ panel: string; /** The floor the person stands on. */ mat: string; shade: number;
};
export type Theme = Record<Phase, Tone>;

/**
 * Three calm tones of one steel blue, all light to mid with dark text, so the app never turns dark or loud. Getting ready is
 * nearly white, resting is a pale sea-grey blue, and working is the deepest: the state reads from its lightness as well.
 */
export const steel: Theme = {
  today: { bg: '#F4F8FA', ink: '#17303F', soft: '#48606F', mark: '#17303F', panel: '#E4EDF3', mat: '#D9E5ED', shade: 0.2 },
  ready: { bg: '#E4EDF3', ink: '#17303F', soft: '#435B6A', mark: '#17303F', panel: '#F6F9FB', mat: '#C9DAE5', shade: 0.24 },
  work: { bg: '#A9C6D9', ink: '#122A39', soft: '#213E50', mark: '#122A39', panel: '#C9DCE8', mat: '#8FB3CA', shade: 0.3 },
  rest: { bg: '#C6DCE2', ink: '#15303D', soft: '#37525F', mark: '#15303D', panel: '#E0EDF0', mat: '#AFCBD3', shade: 0.24 },
  done: { bg: '#F4F8FA', ink: '#17303F', soft: '#48606F', mark: '#17303F', panel: '#E4EDF3', mat: '#D9E5ED', shade: 0.2 },
};
/** For bright daylight: the screen stays white and the number carries the colour. */
export const pale: Theme = {
  today: { bg: '#FFFFFF', ink: '#132A38', soft: '#48606F', mark: '#132A38', panel: '#EEF3F6', mat: '#E4EDF3', shade: 0.2 },
  ready: { bg: '#FFFFFF', ink: '#132A38', soft: '#48606F', mark: '#48606F', panel: '#EEF3F6', mat: '#E4EDF3', shade: 0.2 },
  work: { bg: '#F1F6F9', ink: '#132A38', soft: '#3D5665', mark: '#0B5C80', panel: '#FFFFFF', mat: '#D3E2EC', shade: 0.22 },
  rest: { bg: '#FBFDFD', ink: '#132A38', soft: '#48606F', mark: '#3F7885', panel: '#EAF2F4', mat: '#DFEAED', shade: 0.2 },
  done: { bg: '#FFFFFF', ink: '#132A38', soft: '#48606F', mark: '#0B5C80', panel: '#EEF3F6', mat: '#E4EDF3', shade: 0.2 },
};
/** The one accent: a deep, clear steel teal with white on it. It is the same in every state. */
export const accent = '#0B5C80', onAccent = '#FFFFFF';
export const white = '#FFFFFF', clear = '#FFFFFF00', around = '#E4EDF3';

/** The colour above the level, the level itself, and the controls in it (version 2). */
export type Pair = { air: string; fill: string; panel: string };
export const level: Record<'steel' | 'pale', Record<Phase, Pair>> = {
  steel: {
    today: { air: '#F7FAFB', fill: '#E4EDF3', panel: '#F6F9FB' }, ready: { air: '#F4F8FA', fill: '#D6E3EC', panel: '#EDF3F7' }, work: { air: '#EAF1F6', fill: '#A9C6D9', panel: '#C9DCE8' },
    rest: { air: '#F1F6F8', fill: '#BDD6DD', panel: '#DCEAEE' }, done: { air: '#F7FAFB', fill: '#E4EDF3', panel: '#F6F9FB' },
  },
  pale: {
    today: { air: '#FFFFFF', fill: '#EEF3F6', panel: '#FFFFFF' }, ready: { air: '#FFFFFF', fill: '#EEF3F6', panel: '#FFFFFF' }, work: { air: '#FFFFFF', fill: '#DCE8F0', panel: '#F4F8FA' },
    rest: { air: '#FFFFFF', fill: '#E6F0F2', panel: '#F6FAFB' }, done: { air: '#FFFFFF', fill: '#EEF3F6', panel: '#FFFFFF' },
  },
};
/** The three movements as layers, first to last. */
export const layers = { steel: ['#DCE8F0', '#C3D7E4', '#A9C6D9'], pale: ['#EEF3F6', '#E4EDF3', '#D8E5ED'] } as const;
/** How much was left in a set, from none to three or more: the fewer reps left, the deeper the band (version 7). */
export const effort = { steel: ['#7BA3BE', '#94B7CE', '#BCD3E1', '#DCE8F0'], pale: ['#B7D0DF', '#CFDFEA', '#E1EBF2', '#F1F6F9'] } as const;

/** Frosted glass: a sheet over the screen, and the controls on it (version 9). Plain CSS where the browser can blur. */
export const glass = { sheet: { backgroundColor: '#FFFFFF8C', backdropFilter: 'blur(7px)', WebkitBackdropFilter: 'blur(7px)' }, control: '#FFFFFFA6' } as const;
/** Neighbouring steps of one steel blue (version 10). */
export const ladder: Record<'steel' | 'pale', Record<Phase, string>> = {
  steel: { today: '#E4EDF3', ready: '#D3E1EA', work: '#A9C6D9', rest: '#C2D8E2', done: '#E4EDF3' }, pale: { today: '#FBFCFD', ready: '#F1F6F9', work: '#DFEAF1', rest: '#E9F1F4', done: '#FBFCFD' },
};

/** The clothes and materials of the 3D body: a cool white top and deep blue-grey shorts, plain training clothes. */
export const bodyLook = {
  skin: '#C98E6E', blush: '#D08873', hair: '#2C2A2E', face: '#241F24', top: '#F1F5F8', trim: '#C4D3DF', shorts: '#3A5468', sock: '#F1F5F8', shoe: '#5D7486', sole: '#F1F5F8',
  shadeTint: '#8498AC', shadow: '#1B3A4C', steel: '#D3DEE6', plate: '#4A6274', plateInner: '#9FB4C3', bench: '#4A6274',
} as const;

/** The app's own typefaces: Bricolage for headings and numbers, Atkinson Next for everything you read. */
export const face = {
  text: 'AtkinsonNext400', strong: 'AtkinsonNext600', button: 'AtkinsonNext700', bold: 'Bricolage700', num: 'Bricolage700', slim: 'AtkinsonNext400', narrow: 'BarlowSemiCondensed600',
} as const;
export type Face = keyof typeof face;

/** Milliseconds. Each one belongs to a change; nothing loops. */
export const ms = { wash: 620, slide: 460, tick: 170, press: 90, calm: 160 } as const;
export const size = { edge: 22, target: 48, button: 60, phone: 430, lying: 500, tall: 780, topTall: 52, topShort: 14, foot: 22, footShort: 12 } as const;
export const fade = { pressed: 0.88, off: 0.4 } as const;
/** The text box: always dark on white, and large enough that a phone does not zoom in on it. */
export const input = { fontSize: 17, color: '#17303F', minHeight: 48, paddingVertical: 0 } as const;
/** The same box for people who read at a large text size. */
export const inputLarge = { fontSize: 25 } as const;
