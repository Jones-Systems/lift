// Every visual value of the ten food and protein takes. All three skins are Open Mat: same paper light, Atkinson text,
// pill buttons and tab bar. Refined changes the title face, the leading and the one accent; clinical cools the page and
// tightens the numbers. Layouts use the short words in `box` so spacing stays on one scale.
import type { TextStyle, ViewStyle } from 'react-native';

export type SkinId = 'standard' | 'refined' | 'clinical';

const shared = { onMain: '#ffffff', clear: '#ffffff00', white: '#ffffff', shade: '#12201c8c' } as const;
const palettes = {
  standard: { ...shared, page: '#fcfbf7', card: '#ffffff', ink: '#193d38', soft: '#4b655f', main: '#0b6957', press: '#084f42', tint: '#e6f1ec', quiet: '#e4ecee', edge: '#759087', line: '#d5e3de', mark: '#9cc7ba' },
  refined: { ...shared, page: '#f9f7f1', card: '#fffefb', ink: '#29302c', soft: '#575e57', main: '#3d5347', press: '#2c3e34', tint: '#e7ebe1', quiet: '#eeece3', edge: '#83897f', line: '#dedccf', mark: '#b3bfae' },
  clinical: { ...shared, page: '#f6f9fb', card: '#ffffff', ink: '#1d2f3f', soft: '#4d6274', main: '#28608f', press: '#1c4a72', tint: '#dfeaf3', quiet: '#e9f0f5', edge: '#7a90a2', line: '#d2dee7', mark: '#9dbfda' },
} as const;
export type Palette = Record<keyof (typeof palettes)['standard'], string>;
export type ColorName = keyof Palette;
export const paletteOf = (skin: SkinId): Palette => palettes[skin];

export const face = { bricolage: 'Bricolage700', newsreader: 'BfdNewsreader500', schibsted: 'SchibstedGrotesk_700Bold', text: 'AtkinsonNext400', semi: 'AtkinsonNext600', bold: 'AtkinsonNext700' } as const;
const titleFace: Record<SkinId, string> = { standard: face.bricolage, refined: face.newsreader, clinical: face.schibsted };

export type Role = 'big' | 'title' | 'head' | 'lead' | 'body' | 'strong' | 'button' | 'small' | 'smallStrong' | 'tab';
type Step = readonly [size: number, line: number, spacing: number];
const steps: Record<SkinId, Record<Role, Step>> = {
  standard: { big: [52, 56, -1], title: [34, 38, -0.4], head: [24, 29, -0.2], lead: [21, 31, 0], body: [17, 24, 0], strong: [17, 24, 0], button: [18, 24, 0], small: [16, 22, 0], smallStrong: [16, 22, 0], tab: [12, 15, 0] },
  refined: { big: [54, 58, -0.8], title: [37, 43, -0.5], head: [26, 32, -0.2], lead: [21, 31, 0], body: [18, 27, 0], strong: [18, 27, 0], button: [18, 24, 0], small: [16, 23, 0], smallStrong: [16, 23, 0], tab: [12, 15, 0] },
  clinical: { big: [48, 52, -1.4], title: [29, 34, -0.6], head: [21, 26, -0.3], lead: [19, 27, 0], body: [17, 23, 0], strong: [17, 23, 0], button: [17, 23, 0], small: [16, 21, 0], smallStrong: [16, 21, 0], tab: [12, 15, 0] },
};
const titled: readonly Role[] = ['big', 'title', 'head'];
/** Titles, numbers and tab labels grow less than reading text, so the words get the room. */
const caps: Partial<Record<Role, number>> = { big: 1.25, title: 1.35, head: 1.5, tab: 1.15 };

export function typeOf(skin: SkinId, role: Role, scale: number): TextStyle {
  const [size, line, spacing] = steps[skin][role], by = Math.min(scale, caps[role] ?? scale);
  const family = titled.includes(role) ? titleFace[skin] : role === 'button' ? face.bold : role === 'strong' || role === 'smallStrong' || role === 'tab' ? face.semi : face.text;
  return { fontFamily: family, fontSize: size * by, lineHeight: line * by, letterSpacing: spacing };
}

/** More room between lines, so words inside a sentence are easy to touch. */
export const roomy = (t: TextStyle): TextStyle => ({ ...t, lineHeight: Math.max(48, (t.lineHeight ?? 0) * 1.22) });

export const size = { gutter: 22, top: 18, tabBottom: 10, icon: 22, iconSmall: 18, target: 44, maxWidth: 440, short: 720, bigText: 1.35 } as const;
export const ms = { fade: 200, move: 320, listen: 260 } as const;

const NUMBER: Record<string, readonly (keyof ViewStyle)[]> = {
  p: ['padding'], px: ['paddingHorizontal'], py: ['paddingVertical'], pt: ['paddingTop'], pb: ['paddingBottom'], pl: ['paddingLeft'], pr: ['paddingRight'],
  m: ['margin'], mx: ['marginHorizontal'], my: ['marginVertical'], mt: ['marginTop'], mb: ['marginBottom'], ml: ['marginLeft'], mr: ['marginRight'],
  g: ['gap'], gx: ['columnGap'], gy: ['rowGap'], r: ['borderRadius'], rt: ['borderTopLeftRadius', 'borderTopRightRadius'], rb: ['borderBottomLeftRadius', 'borderBottomRightRadius'],
  w: ['width'], h: ['height'], mw: ['minWidth'], mh: ['minHeight'], xw: ['maxWidth'], xh: ['maxHeight'], top: ['top'], left: ['left'], right: ['right'], bottom: ['bottom'], z: ['zIndex'], f: ['flex'],
};
const WORD: Record<string, ViewStyle> = {
  row: { flexDirection: 'row' }, wrap: { flexWrap: 'wrap' }, center: { alignItems: 'center' }, start: { alignItems: 'flex-start' }, end: { alignItems: 'flex-end' }, base: { alignItems: 'baseline' }, stretch: { alignItems: 'stretch' },
  mid: { justifyContent: 'center' }, between: { justifyContent: 'space-between' }, foot: { justifyContent: 'flex-end' }, grow: { flexGrow: 1 }, shrink: { flexShrink: 1 }, still: { flexShrink: 0 },
  abs: { position: 'absolute' }, fill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }, hide: { overflow: 'hidden' }, full: { width: '100%' }, fit: { maxWidth: '100%' }, half: { width: '48%' }, whole: { width: '100%', height: '100%' }, self: { alignSelf: 'flex-start' }, selfmid: { alignSelf: 'center' }, selfend: { alignSelf: 'flex-end' },
};
const made = new Map<string, ViewStyle>();
/** Layout in short words on the point scale: `box(c, 'row center g12 px22 bg:tint r24')`. */
export function box(c: Palette, spec: string): ViewStyle {
  const key = `${c.page}|${spec}`, known = made.get(key);
  if (known) return known;
  const style: Record<string, unknown> = {};
  for (const word of spec.split(' ')) {
    if (!word) continue;
    if (word in WORD) { Object.assign(style, WORD[word]); continue; }
    const [name, color] = word.split(':');
    if (color && name === 'bg') { style.backgroundColor = c[color as ColorName]; continue; }
    if (color && name.startsWith('bd')) { style.borderWidth = Number(name.slice(2) || 1); style.borderColor = c[color as ColorName]; continue; }
    const match = /^([a-z]+)(-?\d+)$/.exec(word), keys = match ? NUMBER[match[1]] : undefined;
    if (match?.[1] === 'op') { style.opacity = Number(match[2]) / 100; continue; }
    if (!match || !keys) throw new Error(`Unknown layout word: ${word}`);
    for (const k of keys) style[k] = Number(match[2]);
  }
  made.set(key, style as ViewStyle);
  return style as ViewStyle;
}
/** The one soft shadow Open Mat puts under a raised panel. */
export const raised: ViewStyle = { shadowColor: '#193d38', shadowOpacity: 0.08, shadowRadius: 18, shadowOffset: { width: 0, height: 6 }, elevation: 2 };
