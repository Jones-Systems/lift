// Every colour, size and layout value of the warm-up set. The three styles are small shifts of the same app: always light, one accent.
import type { FlexAlignType, TextStyle, ViewStyle } from 'react-native';
import type { Look } from '../../../variants/d/body/looks';

export type StyleName = 'standard' | 'refined' | 'clinical';
export type Ink = 'paper' | 'card' | 'ink' | 'soft' | 'accent' | 'accentDown' | 'onAccent' | 'tint' | 'tintDown' | 'line' | 'calm' | 'calmDown' | 'care' | 'careInk';
export type Colors = Record<Ink, string>;

export const colors: Record<StyleName, Colors> = {
  standard: {
    paper: '#fcfbf7', card: '#ffffff', ink: '#193d38', soft: '#4a655f', accent: '#0b6957', accentDown: '#084f42', onAccent: '#ffffff', tint: '#e4ecee', tintDown: '#d3dfe2', line: '#c3d0d2',
    calm: '#dce8e6', calmDown: '#c9d9d8', care: '#f3e9da', careInk: '#573d17',
  },
  refined: {
    paper: '#faf7f0', card: '#fffefa', ink: '#20332f', soft: '#56655f', accent: '#234a42', accentDown: '#183730', onAccent: '#fffefa', tint: '#ece8dd', tintDown: '#dfdacc', line: '#d0cbbc',
    calm: '#e5e6da', calmDown: '#d6d8cb', care: '#f0e5d5', careInk: '#573d17',
  },
  clinical: {
    paper: '#f4f8fb', card: '#ffffff', ink: '#182b3c', soft: '#4d6276', accent: '#1d5e92', accentDown: '#164a74', onAccent: '#ffffff', tint: '#e1eaf1', tintDown: '#cfdde7', line: '#c4d2dd',
    calm: '#dae6ef', calmDown: '#c7d7e3', care: '#f3e9da', careInk: '#543c1a',
  },
};

export type Kind = 'hero' | 'title' | 'figure' | 'head' | 'name' | 'body' | 'small' | 'tab';
/** Size, line height, face, and how far it may grow with larger text. */
type Role = { size: number; line: number; face: string; most: number };
const TEXT = 'AtkinsonNext400', STRONG = 'AtkinsonNext600', BRICOLAGE = 'Bricolage700', SERIF = 'MwuNewsreader400', SERIF_MID = 'MwuNewsreader500';
const TAB: Role = { size: 12, line: 16, face: STRONG, most: 1.2 };
export const type: Record<StyleName, Record<Kind, Role>> = {
  standard: {
    hero: { size: 44, line: 47, face: BRICOLAGE, most: 1.25 }, title: { size: 31, line: 35, face: BRICOLAGE, most: 1.35 }, figure: { size: 56, line: 60, face: BRICOLAGE, most: 1.25 }, head: { size: 21, line: 27, face: STRONG, most: 1.6 },
    name: { size: 18, line: 24, face: STRONG, most: 2.35 }, body: { size: 17, line: 24, face: TEXT, most: 2.35 }, small: { size: 16, line: 22, face: TEXT, most: 2.35 }, tab: TAB,
  },
  refined: {
    hero: { size: 41, line: 48, face: SERIF, most: 1.25 }, title: { size: 32, line: 39, face: SERIF, most: 1.35 }, figure: { size: 56, line: 62, face: SERIF, most: 1.25 }, head: { size: 23, line: 31, face: SERIF_MID, most: 1.6 },
    name: { size: 18, line: 25, face: STRONG, most: 2.35 }, body: { size: 18, line: 27, face: TEXT, most: 2.35 }, small: { size: 16, line: 23, face: TEXT, most: 2.35 }, tab: TAB,
  },
  clinical: {
    hero: { size: 40, line: 43, face: BRICOLAGE, most: 1.25 }, title: { size: 27, line: 32, face: BRICOLAGE, most: 1.4 }, figure: { size: 58, line: 61, face: BRICOLAGE, most: 1.25 }, head: { size: 20, line: 26, face: STRONG, most: 1.6 },
    name: { size: 17, line: 23, face: STRONG, most: 2.35 }, body: { size: 16, line: 23, face: TEXT, most: 2.35 }, small: { size: 16, line: 21, face: TEXT, most: 2.35 }, tab: TAB,
  },
};
export const round: Record<StyleName, { button: number; panel: number; chip: number }> = { standard: { button: 29, panel: 26, chip: 23 }, refined: { button: 29, panel: 22, chip: 23 }, clinical: { button: 29, panel: 22, chip: 20 } };

export type Space = 0 | 2 | 4 | 6 | 8 | 10 | 12 | 14 | 16 | 18 | 20 | 24 | 28 | 32 | 40 | 48 | 56 | 72 | 96;
export type BoxProps = {
  row?: boolean; wrap?: boolean; g?: Space; p?: Space; px?: Space; py?: Space; pt?: Space; pb?: Space; mt?: Space; mb?: Space; ml?: Space; /** Reaches past the page's side margin. */ out?: Space;
  bg?: Ink; r?: number; fill?: number; grow?: boolean; shrink?: boolean; ends?: boolean; items?: FlexAlignType; self?: FlexAlignType; mid?: boolean; tall?: number; high?: number; wide?: number | `${number}%`; atLeast?: number; ring?: Ink; clip?: boolean; cover?: boolean; base?: boolean; low?: boolean; dim?: number;
};
export function boxStyle(b: BoxProps, c: Colors): ViewStyle {
  const s: ViewStyle = {};
  if (b.row) { s.flexDirection = 'row'; s.alignItems = 'center'; }
  if (b.wrap) s.flexWrap = 'wrap';
  if (b.g !== undefined) s.gap = b.g;
  if (b.p !== undefined) s.padding = b.p;
  if (b.px !== undefined) s.paddingHorizontal = b.px;
  if (b.py !== undefined) s.paddingVertical = b.py;
  if (b.pt !== undefined) s.paddingTop = b.pt;
  if (b.pb !== undefined) s.paddingBottom = b.pb;
  if (b.mt !== undefined) s.marginTop = b.mt;
  if (b.mb !== undefined) s.marginBottom = b.mb;
  if (b.ml !== undefined) s.marginLeft = b.ml;
  if (b.out !== undefined) s.marginHorizontal = -b.out;
  if (b.bg) s.backgroundColor = c[b.bg];
  if (b.r !== undefined) s.borderRadius = b.r;
  if (b.fill !== undefined) { s.flex = b.fill; s.minHeight = 0; s.minWidth = 0; }
  if (b.grow) s.flexGrow = 1;
  if (b.shrink) { s.flexShrink = 1; s.minWidth = 0; }
  if (b.ends) s.justifyContent = 'space-between';
  if (b.low) s.justifyContent = 'flex-end';
  if (b.items) s.alignItems = b.items;
  if (b.base) s.alignItems = 'baseline';
  if (b.self) s.alignSelf = b.self;
  if (b.mid) { s.alignItems = 'center'; s.justifyContent = 'center'; }
  if (b.tall !== undefined) s.minHeight = b.tall;
  if (b.high !== undefined) s.height = b.high;
  if (b.wide !== undefined) s.width = b.wide;
  if (b.atLeast !== undefined) s.minWidth = b.atLeast;
  if (b.ring) { s.borderWidth = 2; s.borderColor = c[b.ring]; }
  if (b.clip) s.overflow = 'hidden';
  if (b.cover) { s.position = 'absolute'; s.top = 0; s.right = 0; s.bottom = 0; s.left = 0; }
  if (b.dim !== undefined) s.opacity = b.dim;
  return s;
}
export type WordProps = { kind?: Kind; ink?: Ink; mid?: boolean; end?: boolean; tab?: boolean; strike?: boolean; under?: boolean; strong?: boolean };
export function wordStyle(w: WordProps, style: StyleName, scale: number): TextStyle {
  const role = type[style][w.kind ?? 'body'], by = Math.min(scale, role.most), s: TextStyle = { fontSize: role.size * by, lineHeight: role.line * by, fontFamily: w.strong ? STRONG : role.face, color: colors[style][w.ink ?? 'ink'] };
  if (w.mid) s.textAlign = 'center';
  if (w.end) s.textAlign = 'right';
  if (w.tab) s.fontVariant = ['tabular-nums'];
  if (w.strike) s.textDecorationLine = 'line-through';
  if (w.under) s.textDecorationLine = 'underline';
  return s;
}
export const fieldStyle = (style: StyleName, scale: number): TextStyle => {
  const c = colors[style], role = type[style].body, by = Math.min(scale, role.most);
  return { minHeight: 52, borderRadius: round[style].chip, backgroundColor: c.card, borderWidth: 1.5, borderColor: c.line, paddingHorizontal: 16, paddingVertical: 10, color: c.ink, fontFamily: role.face, fontSize: role.size * by, lineHeight: role.line * by, flexShrink: 1, flexGrow: 1, minWidth: 0 };
};
export const layout = { widest: 480, /** The set panel's top corners. */ panel: 28, sheetMost: '88%', /** Lets the last line of the text scroll up to the top. */ lyrics: 260, /** A handle easier to grab than it looks. */ reach: 7, safeTop: 14, safeBottom: 12, /** From this height a web preview draws the phone's own bar, as the app's pages do. */ tall: 780, islandTop: 58, homeBar: 26, target: 48, side: 22, scrim: '#14202a5c', /** Below this height the person gets less room. */ short: 720, sheet: 26 } as const;
export const ms = { rise: 260, tone: 620, person: 420, mark: 1400, glide: 320 } as const;
export const riseBy = 10;
export const icons = { size: 22, small: 18 } as const;

/* The 3D person: slate and ink clothes, even light, nothing round it. */
export const REP_SPEED = 0.8;
/** The foot of the picture fades, so a shadow never ends in a straight line. */
const fade = 'linear-gradient(to bottom, #000 88%, transparent)';
export const canvasCss = { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', maskImage: fade, webkitMaskImage: fade } as const;
const SKIN = '#b98769';
const dressed = {
  halo: ['#ffffff', '#ffffff'], skin: SKIN, blush: SKIN, hair: '#3a332f', face: '#3a332f', top: '#6f858b', trim: '#6f858b', shorts: '#2c444a', sock: '#dfe3e0', shoe: '#39494d', sole: '#d9dedb',
  shadow: '#0c2723', steel: '#c4cccd', plate: '#36474b', plateInner: '#55686c', bench: '#36474b',
} as const;
/** The body as a person in training clothes; `back` is the colour of the screen behind it. */
export function lookOn(back: string): Look {
  return { ...dressed, main: [SKIN, SKIN, SKIN], help: [SKIN, SKIN, SKIN], sky: [back, back], disc: back, mat: back, matEdge: back, shadeTint: '#8f9296', shade: 0.2 };
}
