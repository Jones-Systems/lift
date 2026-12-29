// Colour, lettering and shape for the ten versions. Lettering, spacing and controls are Form's own (Open Mat 3D); the
// clinical shift is cool white, steel blue and a little more on each screen. Always light. Versions 1 to 7 wear CLINIC;
// 8 to 10 are three quieter or clearer readings of it.
import type { TextStyle, ViewStyle } from 'react-native';
import { CLINIC_LOOK, type Look } from './figure/look';

export type Skin = {
  paper: string; panel: string; tint: string; line: string; ink: string; soft: string; steel: string;
  /** The main button: its face, the lip it sinks into, and its words. */ deep: string; lip: string; onDeep: string; onDeepSoft: string;
  /** The one accent: whatever is now. */ live: string; liveInk: string; onLive: string; clear: string; dim: string;
  /** The whole screen while a set is being lifted, where a version uses that. */ lift: string;
  font: { text: string; strong: string; bold: string; num: string }; /** How large and tight the leading words are set. */ hero: number; track: number;
  round: { s: number; m: number; l: number }; look: Look;
};

const FORM = { text: 'AtkinsonNext400', strong: 'AtkinsonNext600', bold: 'Bricolage700', num: 'AtkinsonNext600' };
export const CLINIC: Skin = {
  paper: '#f4f8fa', panel: '#ffffff', tint: '#e2ebf1', line: '#c6d4de', ink: '#16303f', soft: '#4b6473', steel: '#3d708f', deep: '#24597a', lip: '#173f58', onDeep: '#ffffff', onDeepSoft: '#cfdfe9',
  live: '#cf6238', liveInk: '#9c4420', onLive: '#ffffff', clear: '#f4f8fa00', dim: '#16303f59', lift: '#f4f8fa', font: FORM, hero: 1, track: -0.6, round: { s: 16, m: 24, l: 32 }, look: CLINIC_LOOK,
};
/** 8. White on white: no tinted panels, more air, larger lettering, steel as the only accent. */
export const WHITE: Skin = {
  ...CLINIC, paper: '#ffffff', tint: '#e8eff4', line: '#d6e0e7', clear: '#ffffff00', lift: '#ffffff', live: '#24597a', liveInk: '#24597a', hero: 1.12,
};
/** 9. Raised white sheets on a cool grey page. */
export const SHEETS: Skin = { ...CLINIC, paper: '#e4ecf1', tint: '#d5e1e9', line: '#b4c6d2', clear: '#e4ecf100', lift: '#e4ecf1' };
/** 10. One calm steel tone stands low behind the button and rises over the whole screen while you lift. */
export const TONE: Skin = { ...CLINIC, lift: '#c5dae7', soft: '#3a5361', hero: 1.16, line: '#a9bfcd' };

/** Sizes every version shares. */
export const Z = { edge: 20, target: 48, button: 58, lip: 5, wide: 440, tall: 956, short: 720, pressed: 0.62, off: 0.38, slot: 28, quick: 180, calm: 240, slow: 420, line: 3 } as const;

/** Named measures for insets, margins and overhangs, in points unless they are a share of the width. */
export const SP = {
  rail: 3, bar: 4, tuck: 5, snug: 6, near: 8, inset: 10, side: 12, head: 16, edge: 20, wide: 24,
  outNear: -8, outInset: -10, outBody: -14, outEdge: -20, half: '50%', pastText: '24%',
  numberSlot: 44, valueSlot: 58, personLow: 60, personMid: 130, personTall: 160, stepTop: 24, stepFoot: 10,
} as const;

// Small builders, so a screen reads as its layout. Values are points.
export const pad = (y: number, x = y): ViewStyle => ({ paddingVertical: y, paddingHorizontal: x });
export const row = (gap = 0, more: ViewStyle = {}): ViewStyle => ({ flexDirection: 'row', alignItems: 'center', gap, ...more });
export const col = (gap = 0, more: ViewStyle = {}): ViewStyle => ({ gap, ...more });
export const box = (width: ViewStyle['width'], height: ViewStyle['height'] = width): ViewStyle => ({ width, height });
export const high = (height: ViewStyle['height']): ViewStyle => ({ height });
export const least = (minHeight: number, minWidth?: number): ViewStyle => ({ minHeight, ...(minWidth ? { minWidth } : {}) });
export const rad = (borderRadius: number): ViewStyle => ({ borderRadius, borderCurve: 'continuous' });
export const bg = (backgroundColor: string): ViewStyle => ({ backgroundColor });
export const edge = (borderColor: string, borderWidth = 1): ViewStyle => ({ borderColor, borderWidth });
export const see = (opacity: number): ViewStyle => ({ opacity });
export const at = (place: Pick<ViewStyle, 'top' | 'left' | 'right' | 'bottom'>): ViewStyle => ({ position: 'absolute', ...place });
export const up = (marginTop: number): ViewStyle => ({ marginTop });
export const under = (marginBottom: number): ViewStyle => ({ marginBottom });
export const wide = (maxWidth: ViewStyle['maxWidth']): ViewStyle => ({ maxWidth });
export const flex = (n = 1): ViewStyle => ({ flex: n, minWidth: 0, minHeight: 0 });
export const type = (fontSize: number, lineHeight: number, fontFamily: string, color: string, letterSpacing = 0): TextStyle => ({ fontSize, lineHeight, fontFamily, color, letterSpacing });
/** Plain CSS that only the web knows: changes of colour, size and place that travel and stop. */
export const glide = (what: string, ms: number): ViewStyle => ({ transitionProperty: what, transitionDuration: `${ms}ms`, transitionTimingFunction: 'cubic-bezier(.2,.8,.2,1)' } as unknown as ViewStyle);
export const css = (rules: Record<string, string | number>): ViewStyle => rules as unknown as ViewStyle;
/** A sheet that lies a little above the page. */
export const raised = (skin: Skin): ViewStyle => css({ boxShadow: `0 1px 2px ${skin.lip}14, 0 10px 28px ${skin.lip}1c` });
