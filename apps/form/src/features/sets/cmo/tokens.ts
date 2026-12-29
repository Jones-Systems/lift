// The three looks of this set and the small style words its screens are built from. Every visual value lives here.
// Standard is the Form app as it is. Refined and clinical are small shifts of it: type, spacing, density and one accent.
import type { TextStyle, ViewStyle } from 'react-native';

export type SkinId = 'standard' | 'refined' | 'clinical';
export type Tone = 'paper' | 'panel' | 'ink' | 'soft' | 'line' | 'quiet' | 'deep' | 'accent' | 'lip' | 'on' | 'clear' | 'scrim';
export type Kind = 'big' | 'title' | 'head' | 'body' | 'strong' | 'small' | 'note' | 'tab' | 'button';
type Face = readonly [family: string, size: number, line: number];
export type Skin = Readonly<{ id: SkinId; color: Readonly<Record<Tone, string>>; type: Readonly<Record<Kind, Face>>; gutter: number; buttonHigh: number; buttonLip: number; radius: number }>;

const A4 = 'AtkinsonNext400', A6 = 'AtkinsonNext600', A7 = 'AtkinsonNext700', B7 = 'Bricolage700', N5 = 'Newsreader500';
export const SKINS: Record<SkinId, Skin> = {
  standard: {
    id: 'standard', gutter: 22, buttonHigh: 56, buttonLip: 4, radius: 24,
    color: { paper: '#fcfbf7', panel: '#ffffff', ink: '#193d38', soft: '#4c6a63', line: '#d5dfdf', quiet: '#e4ecee', deep: '#cddadc', accent: '#0b6957', lip: '#084f42', on: '#ffffff', clear: '#ffffff00', scrim: '#193d3859' },
    type: { big: [B7, 46, 50], title: [B7, 28, 33], head: [A7, 20, 26], body: [A4, 17, 24], strong: [A6, 17, 24], small: [A4, 16, 22], note: [A6, 16, 22], tab: [A6, 13, 16], button: [A7, 18, 24] },
  },
  refined: {
    id: 'refined', gutter: 28, buttonHigh: 58, buttonLip: 0, radius: 20,
    color: { paper: '#f9f6ef', panel: '#fffdf8', ink: '#26322f', soft: '#56625d', line: '#ddd8cb', quiet: '#eeeadf', deep: '#e0dacb', accent: '#1f4d46', lip: '#1f4d46', on: '#fffdf8', clear: '#ffffff00', scrim: '#26322f59' },
    type: { big: [N5, 46, 52], title: [N5, 32, 38], head: [N5, 23, 29], body: [A4, 18, 27], strong: [A6, 18, 26], small: [A4, 17, 24], note: [A6, 17, 24], tab: [A6, 13, 16], button: [A6, 18, 24] },
  },
  clinical: {
    id: 'clinical', gutter: 20, buttonHigh: 52, buttonLip: 0, radius: 18,
    color: { paper: '#f7fafc', panel: '#ffffff', ink: '#1f3343', soft: '#516777', line: '#d3dfe7', quiet: '#e5edf3', deep: '#d0dee8', accent: '#2a648c', lip: '#2a648c', on: '#ffffff', clear: '#ffffff00', scrim: '#1f334359' },
    type: { big: [B7, 50, 52], title: [A7, 25, 30], head: [A7, 18, 23], body: [A4, 16, 22], strong: [A6, 16, 22], small: [A4, 16, 21], note: [A6, 16, 21], tab: [A6, 13, 16], button: [A7, 17, 22] },
  },
};

export const size = { status: 46, tabs: 60, home: 18, target: 44, knob: 26, track: 32, trackWide: 54, icon: 22, iconSmall: 18, press: 0.72, rise: 12, moveMs: 260, stagger: 40, titleMost: 1.45, buttonMost: 1.6, roomy: 1.35 } as const;

const FIXED: Record<string, ViewStyle> = {
  row: { flexDirection: 'row', alignItems: 'center' }, top: { alignItems: 'flex-start' }, base: { alignItems: 'baseline' }, col: { flexDirection: 'column', alignItems: 'stretch' }, wrap: { flexWrap: 'wrap' },
  center: { alignItems: 'center' }, mid: { justifyContent: 'center' }, between: { justifyContent: 'space-between' }, end: { justifyContent: 'flex-end' },
  fill: { flex: 1 }, grow: { flexGrow: 1 }, shrink: { flexShrink: 1 }, hold: { flexShrink: 0 }, start: { alignSelf: 'flex-start' }, middle: { alignSelf: 'center' }, stretch: { alignSelf: 'stretch' },
  abs: { position: 'absolute' }, cover: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }, clip: { overflow: 'hidden' }, wide: { width: '100%' },
  round: { borderRadius: 999 }, lift: { shadowColor: '#193d38', shadowOpacity: 0.1, shadowRadius: 18, shadowOffset: { width: 0, height: 6 } }, zero: { minWidth: 0 },
};
const SIDES: Record<string, readonly (keyof ViewStyle)[]> = {
  p: ['padding'], px: ['paddingHorizontal'], py: ['paddingVertical'], pt: ['paddingTop'], pb: ['paddingBottom'], pl: ['paddingLeft'], pr: ['paddingRight'],
  mt: ['marginTop'], mb: ['marginBottom'], ml: ['marginLeft'], mr: ['marginRight'], gap: ['gap'], w: ['width'], h: ['height'], minh: ['minHeight'], minw: ['minWidth'], maxw: ['maxWidth'], maxh: ['maxHeight'],
  r: ['borderRadius'], t: ['top'], b: ['bottom'], l: ['left'], ri: ['right'], z: ['zIndex'], flex: ['flex'], line: ['borderWidth'],
};

/** `x('row gap-12 px-16 bg-quiet r-20')`: a style from small words. `g` stands for the page's side margin. */
export function styler(skin: Skin): (words: string) => ViewStyle {
  const seen = new Map<string, ViewStyle>();
  return (words) => {
    const known = seen.get(words); if (known) return known;
    const out: Record<string, unknown> = {};
    for (const word of words.split(' ').filter(Boolean)) {
      if (FIXED[word]) { Object.assign(out, FIXED[word]); continue; }
      const cut = word.indexOf('-'), name = word.slice(0, cut), value = word.slice(cut + 1);
      if (name === 'bg') out.backgroundColor = skin.color[value as Tone];
      else if (name === 'edge') { out.borderColor = skin.color[value as Tone]; out.borderWidth ??= 1.5; }
      else if (name === 'o') out.opacity = Number(value) / 100;
      else if (SIDES[name]) for (const side of SIDES[name]) out[side] = value === 'g' ? skin.gutter : value === '-g' ? -skin.gutter : Number(value);
      else throw new Error(`Unknown style word: ${word}`);
    }
    seen.set(words, out as ViewStyle); return out as ViewStyle;
  };
}
export function typeStyle(skin: Skin, kind: Kind, tone: Tone, scale: number): TextStyle {
  const [fontFamily, fontSize, lineHeight] = skin.type[kind], most = kind === 'big' || kind === 'title' ? size.titleMost : kind === 'tab' ? 1 : kind === 'button' ? size.buttonMost : Infinity, by = Math.min(scale, most);
  return { fontFamily, fontSize: fontSize * by, lineHeight: lineHeight * by, color: skin.color[tone], ...(kind === 'big' ? { letterSpacing: skin.id === 'refined' ? -0.6 : -1 } : null) };
}
export const SCALES: Record<string, number> = { standard: 1, ax2: 1.94, large: 2.35 };
/** The app fills a phone. In a wider window it stands in the middle at the reference phone's size. */
export const frame = {
  page: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fcfbf7' },
  phone: { flex: 1, width: '100%', maxWidth: 440, maxHeight: 956, overflow: 'hidden' },
} as const satisfies Record<string, ViewStyle>;
