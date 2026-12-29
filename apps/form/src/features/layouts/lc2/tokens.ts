// Community, refined: the look shared by ten layouts. Paper, ink and the one green come from Form's own tokens, so these
// screens read as the same product. Titles use Newsreader (open licence, see assets/newsreader-OFL.txt).
import { L, light, t } from '../../shared/tokens';

export const fonts = {
  LC2Serif: require('./assets/Newsreader_400Regular.ttf'),
  LC2SerifMedium: require('./assets/Newsreader_500Medium.ttf'),
  LC2SerifItalic: require('./assets/Newsreader_400Regular_Italic.ttf'),
};

export type Look = {
  id: string; page: string; panel: string; tone: string; ink: string; soft: string; line: string; accent: string; onAccent: string; pale: string;
  radius: number; titleFont: string; titleScale: number; shadow: string; ms: number; figure: { sky: string; mat: string };
};
/** The base look of layouts 1 to 7. */
export const paper: Look = {
  id: 'paper', page: light.color.paper, panel: light.color.surface, tone: '#e3ece6', ink: t.color.ink, soft: t.color.secondary, line: '#dfe3da',
  accent: t.color.action, onAccent: t.color.onAction, pale: '#edf3ee', radius: 24, titleFont: 'LC2SerifMedium', titleScale: 1,
  shadow: light.elevation.e1, ms: 420, figure: { sky: '#e9eee6', mat: '#cfd8cd' },
};
/** 8. One quiet green fills the screen; the introduction lies on it as a single white sheet, set in italics. */
export const sage: Look = { ...paper, id: 'sage', page: '#d5e2d9', panel: '#fdfdfa', tone: '#c8d8ce', soft: '#3f5c54', line: '#bccdc3', pale: '#e6eee8', titleFont: 'LC2SerifItalic', titleScale: 1.12, radius: 10, shadow: light.elevation.e3, ms: 620 };
/** 9. White space and very large lettering. No panels and no shadows; size alone says what matters. */
export const open: Look = { ...paper, id: 'open', page: '#ffffff', panel: '#ffffff', tone: '#f1f1ec', line: '#e6e6df', pale: '#f3f4ef', titleScale: 1.3, radius: 32, shadow: 'none', ms: 320, figure: { sky: '#f1f1ec', mat: '#dcdcd3' } };
/** 10. Warm stone from edge to edge behind the figure, with words on frosted glass. */
export const stone: Look = { ...paper, id: 'stone', page: '#e8e2d7', panel: '#fffdf8eb', tone: '#ddd5c7', soft: '#4c5d56', line: '#d6cdbd', pale: '#efe9de', titleFont: 'LC2SerifMedium', radius: 30, shadow: light.elevation.e2, ms: 520, figure: { sky: '#e8e2d7', mat: '#cfc5b3' } };

export type Kind = 'display' | 'title' | 'heading' | 'quote' | 'lead' | 'body' | 'strong' | 'small' | 'smallStrong';
export const type: Record<Kind, { size: number; line: number; font: string | null }> = {
  display: { size: 38, line: 43, font: null }, title: { size: 30, line: 36, font: null }, heading: { size: 23, line: 29, font: null },
  quote: { size: 21, line: 31, font: 'LC2Serif' }, lead: { size: 19, line: 28, font: 'AtkinsonNext400' },
  body: { size: 17, line: 25, font: 'AtkinsonNext400' }, strong: { size: 17, line: 24, font: 'AtkinsonNext600' },
  small: { size: 16, line: 22, font: 'AtkinsonNext400' }, smallStrong: { size: 16, line: 22, font: 'AtkinsonNext600' },
};
export const size = {
  target: 48, button: 56, phone: L.viewport.width, phoneHigh: L.viewport.height, gutter: 24, topTall: 54, topShort: 22, foot: 14,
  scrim: '#193d3840', glass: 'blur(18px)', clear: 'transparent', sheetShare: 0.92,
} as const;
/** Calm, muted clothes for the 3D figure, close to the colours of the page. */
export const clothes = {
  skin: '#c69377', blush: '#c08670', hair: '#5d5350', face: '#40352f', top: '#8fa79a', trim: '#83998d', shorts: '#4a5f5a', sock: '#e8e5dc', shoe: '#6d7873', sole: '#e8e5dc',
  main: ['#8fb3a4', '#5f9682', '#3a7a66'], help: ['#b9ccc2', '#a5bdb1', '#94afa2'], halo: ['#5f9682', '#a5bdb1'],
  shadeTint: '#a08f84', shadow: '#4b5a50', shade: 0.24, steel: '#d8dcd8', plate: '#6d7873', plateInner: '#a5b0a9', bench: '#6d7873',
} as const;
/** Lettering used outside the text scale, and the small amounts of space and line the parts share. */
export const face = { serif: 'LC2Serif', serifMedium: 'LC2SerifMedium', serifItalic: 'LC2SerifItalic', label: 'AtkinsonNext600' } as const;
export const space = { s0_65: 0.65, s1: 1, s4: 4, s5: 5, s8: 8, s10: 10, s12: 12, s14: 14, s16: 16, s17: 17, s18: 18, s22: 22, s24: 24, s28: 28, s32: 32 } as const;
