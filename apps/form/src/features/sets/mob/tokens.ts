// Every colour, size and layout value of the set. The three styles are small shifts of the same app: always light, one accent.
import type { FlexAlignType, TextStyle, ViewStyle } from 'react-native';
import type { Look } from '../../../variants/d/body/looks';

export type StyleName = 'standard' | 'refined' | 'clinical';
export type Ink = 'paper' | 'card' | 'ink' | 'soft' | 'accent' | 'accentDown' | 'onAccent' | 'tint' | 'tintDown' | 'line' | 'calm' | 'calmDown' | 'care' | 'careInk';
export type Colors = Record<Ink, string>;

export const colors: Record<StyleName, Colors> = {
  standard: {
    paper: '#fcfbf7', card: '#ffffff', ink: '#193d38', soft: '#4a655f', accent: '#0b6957', accentDown: '#084f42', onAccent: '#ffffff', tint: '#e4ecee', tintDown: '#d3dfe2', line: '#c3d0d2',
    calm: '#d8e5e5', calmDown: '#c8d9da', care: '#f3e9da', careInk: '#573d17',
  },
  refined: {
    paper: '#faf7f0', card: '#fffefa', ink: '#20332f', soft: '#56655f', accent: '#234a42', accentDown: '#183730', onAccent: '#fffefa', tint: '#ece8dd', tintDown: '#dfdacc', line: '#d0cbbc',
    calm: '#e3e4d9', calmDown: '#d6d8cb', care: '#f0e5d5', careInk: '#573d17',
  },
  clinical: {
    paper: '#f4f8fb', card: '#ffffff', ink: '#182b3c', soft: '#4d6276', accent: '#1d5e92', accentDown: '#164a74', onAccent: '#ffffff', tint: '#e1eaf1', tintDown: '#cfdde7', line: '#c4d2dd',
    calm: '#d8e4ed', calmDown: '#c7d7e3', care: '#f3e9da', careInk: '#543c1a',
  },
};

export type Kind = 'hero' | 'title' | 'figure' | 'head' | 'name' | 'body' | 'small';
/** Size, line height, face, and how far it may grow with larger text. */
type Role = { size: number; line: number; face: string; most: number };
const TEXT = 'AtkinsonNext400', STRONG = 'AtkinsonNext600', BRICOLAGE = 'Bricolage700', SERIF = 'MobNewsreader400', SERIF_MID = 'MobNewsreader500', GROTESK = 'SchibstedGrotesk_600SemiBold';
export const type: Record<StyleName, Record<Kind, Role>> = {
  standard: {
    hero: { size: 44, line: 47, face: BRICOLAGE, most: 1.25 }, title: { size: 32, line: 36, face: BRICOLAGE, most: 1.35 }, figure: { size: 56, line: 60, face: BRICOLAGE, most: 1.25 }, head: { size: 21, line: 27, face: STRONG, most: 1.5 },
    name: { size: 18, line: 24, face: STRONG, most: 2.35 }, body: { size: 17, line: 24, face: TEXT, most: 2.35 }, small: { size: 16, line: 22, face: TEXT, most: 2.35 },
  },
  refined: {
    hero: { size: 42, line: 48, face: SERIF, most: 1.25 }, title: { size: 33, line: 39, face: SERIF, most: 1.35 }, figure: { size: 58, line: 64, face: SERIF, most: 1.25 }, head: { size: 23, line: 31, face: SERIF_MID, most: 1.5 },
    name: { size: 18, line: 25, face: STRONG, most: 2.35 }, body: { size: 18, line: 27, face: TEXT, most: 2.35 }, small: { size: 16, line: 23, face: TEXT, most: 2.35 },
  },
  clinical: {
    hero: { size: 38, line: 42, face: GROTESK, most: 1.3 }, title: { size: 27, line: 33, face: GROTESK, most: 1.4 }, figure: { size: 60, line: 62, face: GROTESK, most: 1.25 }, head: { size: 20, line: 26, face: GROTESK, most: 1.5 },
    name: { size: 17, line: 23, face: STRONG, most: 2.35 }, body: { size: 16, line: 23, face: TEXT, most: 2.35 }, small: { size: 16, line: 21, face: TEXT, most: 2.35 },
  },
};
export const round: Record<StyleName, { button: number; panel: number; chip: number }> = { standard: { button: 29, panel: 24, chip: 22 }, refined: { button: 14, panel: 18, chip: 14 }, clinical: { button: 16, panel: 20, chip: 14 } };

export type Space = 0 | 2 | 4 | 6 | 8 | 10 | 12 | 14 | 16 | 18 | 20 | 24 | 28 | 32 | 40 | 48 | 56 | 72 | 96;
export type BoxProps = {
  row?: boolean; wrap?: boolean; g?: Space; p?: Space; px?: Space; py?: Space; pt?: Space; pb?: Space; mt?: Space; mb?: Space; ml?: Space; mr?: Space; /** Reaches past the page's side margin. */ out?: Space;
  bg?: Ink; r?: number; fill?: number; grow?: boolean; shrink?: boolean; ends?: boolean; items?: FlexAlignType; self?: FlexAlignType; mid?: boolean; tall?: number; wide?: number; ring?: Ink; clip?: boolean; cover?: boolean; /** With `cover`: a little wider than the text it lies behind. */ halo?: boolean; base?: boolean; dim?: number;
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
  if (b.mr !== undefined) s.marginRight = b.mr;
  if (b.out !== undefined) s.marginHorizontal = -b.out;
  if (b.bg) s.backgroundColor = c[b.bg];
  if (b.r !== undefined) s.borderRadius = b.r;
  if (b.fill !== undefined) { s.flex = b.fill; s.minHeight = 0; }
  if (b.grow) s.flexGrow = 1;
  if (b.shrink) { s.flexShrink = 1; s.minWidth = 0; }
  if (b.ends) s.justifyContent = 'space-between';
  if (b.items) s.alignItems = b.items;
  if (b.base) s.alignItems = 'baseline';
  if (b.self) s.alignSelf = b.self;
  if (b.mid) { s.alignItems = 'center'; s.justifyContent = 'center'; }
  if (b.tall !== undefined) s.minHeight = b.tall;
  if (b.wide !== undefined) s.width = b.wide;
  if (b.ring) { s.borderWidth = 2; s.borderColor = c[b.ring]; }
  if (b.clip) s.overflow = 'hidden';
  if (b.cover) { s.position = 'absolute'; s.top = 0; s.right = 0; s.bottom = 0; s.left = 0; }
  if (b.halo) { s.left = -10; s.right = -10; }
  if (b.dim !== undefined) s.opacity = b.dim;
  return s;
}
export type WordProps = { kind?: Kind; ink?: Ink; mid?: boolean; end?: boolean; tab?: boolean; strike?: boolean; under?: boolean; strong?: boolean; /** Words inside a paragraph that can be tapped: the fingertip area is taller than the line. */ reach?: boolean; /** The paragraph those words sit in: every line as tall as the tappable ones. */ airy?: boolean };
const REACH = 8;
export function wordStyle(w: WordProps, style: StyleName, scale: number): TextStyle {
  const role = type[style][w.kind ?? 'body'], by = Math.min(scale, role.most), s: TextStyle = { fontSize: role.size * by, lineHeight: role.line * by, fontFamily: w.strong ? STRONG : role.face, color: colors[style][w.ink ?? 'ink'] };
  if (w.mid) s.textAlign = 'center';
  if (w.end) s.textAlign = 'right';
  if (w.tab) s.fontVariant = ['tabular-nums'];
  if (w.strike) s.textDecorationLine = 'line-through';
  if (w.under) s.textDecorationLine = 'underline';
  if (w.reach) s.paddingVertical = REACH;
  if (w.airy) s.lineHeight = role.line * by + REACH * 2;
  return s;
}
export const fieldStyle = (style: StyleName, scale: number, tall: boolean, grow: boolean, digits = false): TextStyle => {
  const c = colors[style], role = type[style].body, by = Math.min(scale, role.most);
  return { minHeight: tall ? Math.max(148, role.line * by * 4 + 28) : 52, borderRadius: round[style].chip, backgroundColor: c.card, borderWidth: 1.5, borderColor: c.line, paddingHorizontal: digits ? 4 : 14, paddingVertical: tall ? 12 : 10, textAlign: digits ? 'center' : 'auto', color: c.ink, fontFamily: digits ? STRONG : role.face, fontSize: role.size * by, lineHeight: role.line * by, textAlignVertical: tall ? 'top' : 'center', minWidth: 0, flexShrink: grow ? 1 : 0, flexGrow: grow ? 1 : 0 };
};
export const layout = { widest: 480, safeTop: 14, safeBottom: 12, target: 48, side: 20, scrim: '#14202a73', short: 720, demo: 220, choice: 144, timeColumn: 96, planTabScale: 1.6 } as const;
export const ms = { rise: 260, tone: 480, person: 420, mark: 1400, word: 62 } as const;
export const riseBy = 10;
export const icons = { size: 22, small: 18, big: 36, stroke: 2 } as const;
export const sheetStyle = (bottom: number): ViewStyle => ({ borderTopLeftRadius: 26, borderTopRightRadius: 26, maxHeight: '90%', paddingBottom: bottom });
/** Pages that go sideways: how much of the next one shows, and the space between. */
export const pages = { peek: 52, gap: 12, box: { flexGrow: 1, flexShrink: 0, marginTop: 10 } as ViewStyle, row: { paddingHorizontal: 20, gap: 12 } as ViewStyle } as const;

/* The 3D person: slate and ink clothes, even light, nothing round it. */
export const REP_SPEED = 0.72;
/** The foot of the picture fades, so a shadow never ends in a straight line. */
const fade = 'linear-gradient(to bottom, #000 88%, transparent)';
export const canvasCss = { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', maskImage: fade, webkitMaskImage: fade } as const;
const SKIN = '#b98769';
const dressed = {
  halo: ['#ffffff', '#ffffff'], skin: SKIN, blush: SKIN, hair: '#3a332f', face: '#3a332f', top: '#6f858b', trim: '#6f858b', shorts: '#2c444a', sock: '#dfe3e0', shoe: '#39494d', sole: '#d9dedb',
  shadow: '#0c2723', steel: '#c4cccd', plate: '#36474b', plateInner: '#55686c', bench: '#36474b',
} as const;
/** Simply a person: the muscles are not coloured in, which reads as clothing on this body. */
export function lookOn(back: string): Look {
  return { ...dressed, main: [SKIN, SKIN, SKIN], help: [SKIN, SKIN, SKIN], sky: [back, back], disc: back, mat: back, matEdge: back, shadeTint: '#8f9296', shade: 0.2 };
}
