import React, { createContext, useContext, useEffect, useState } from 'react';
import { AccessibilityInfo, PixelRatio, Platform, useWindowDimensions, type TextStyle, type ViewStyle } from 'react-native';
import { Easing } from 'react-native-reanimated';
import { tokens as t } from './generatedtokens';

export { t };
export type TypeRole = keyof typeof t.type;
export type TextTone = keyof typeof t.role.text;
export const easingOut = Easing.bezier(...t.motion.easing.out);
export const easingStandard = Easing.bezier(...t.motion.easing.standard);
export const shadow = (kind: keyof typeof t.shadow) => t.shadow[kind].map(s => ({ color:s.color, offsetX:s.offsetX, offsetY:s.offsetY, blurRadius:s.blur, spreadDistance:s.spread }));
export const MarginEnvironment = createContext({ stacked:false, webLarge:false, reducedMotion:false, width:t.render.phoneWidth as number });
export const useMargin = () => useContext(MarginEnvironment);
export function useMarginEnvironment(width: number) {
  const { fontScale } = useWindowDimensions();
  const [reducedMotion, setReduced] = useState(false);
  // The gallery's shared Large (AX2) toggle (`text=ax2|large`) shows the same stacked layout as `dynamic_type=accessibility1`.
  const query = Platform.OS === 'web' && typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
  const webLarge = !!query && (query.get('dynamic_type') === 'accessibility1' || query.get('text') === 'ax2' || query.get('text') === 'large');
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduced);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => sub.remove();
  }, []);
  return { width, reducedMotion, webLarge, stacked:webLarge || Math.max(fontScale, PixelRatio.getFontScale()) >= t.a11y.stackedMarginScale };
}
// Figures line up: entries and figures are set in Plex Mono, and the Grotesk meta and label roles that carry counts,
// minutes and set numbers ("Confirm set 2", "35 min · 5 movements") use tabular numerals, so a changing value never
// reflows its line. Reading and display text keeps proportional figures.
const tabularRoles: readonly string[] = ['entry', 'figure', 'meta', 'label'];
export const isTabularRole = (role: TypeRole) => tabularRoles.some(prefix => role.startsWith(prefix));
/** `figures` false drops the tabular feature from a tabular role: a line of that role with no figure in it. */
export function textStyle(role: TypeRole, webLarge = false, figures = true): TextStyle {
  const type = t.type[role];
  return { fontFamily:type.fontFamily, fontSize:webLarge ? t.accessibilityType[role].size : type.fontSize, lineHeight:webLarge ? t.accessibilityType[role].line_height : type.lineHeight, letterSpacing:type.letterSpacing, color:t.role.text.primary, fontVariant:figures && isTabularRole(role) ? ['tabular-nums'] : undefined };
}
// Schibsted Grotesk's tabular feature does not stop at the figures: it also sets the period, the comma and other
// punctuation on a figure's width ("The target is a guide . Record what you did ."). So in the Grotesk roles only the
// figures themselves are tabular. A line with no figure is reading text and takes no numeric feature; a line that mixes
// figures with punctuation is split into runs, and the text between its figures is set proportional. Plex Mono is
// fixed-width throughout, so the entry and figure roles need none of this.
const groteskFigureRoles: readonly string[] = ['meta', 'label'];
export const splitsFigures = (role: TypeRole) => groteskFigureRoles.some(prefix => role.startsWith(prefix));
export const proportionalRun: TextStyle = { fontVariant:['proportional-nums'] };
export type FigureRun = { text:string; figure:boolean };
/** A line as alternating runs of digits and the text between them, in order. No digit: one run, `figure` false. */
export function figureRuns(text: string): FigureRun[] {
  return text.split(/(\d+)/).filter(part => part !== '').map(part => ({ text:part, figure:/^\d+$/.test(part) }));
}
/** True when a run of text between figures holds punctuation or a symbol: the glyphs the tabular feature would widen. */
export const hasPunctuation = (text: string) => /[^\p{L}\p{N}\s]/u.test(text);
export const contentStyle = (stacked: boolean): ViewStyle => ({ marginLeft:stacked ? t.layout.stackedMarginContentLeft : t.layout.contentLeft, marginRight:t.layout.contentRightInset });
export const focusStyle: ViewStyle = { outlineColor:t.role.line.focus, outlineWidth:t.border.focus, outlineOffset:t.border.focusOffset, outlineStyle:'solid' };
export const s = {
  flex: { flex:1 }, row: { flexDirection:'row', alignItems:'flex-start', gap:t.space.xs },
  copy: { flex:1, minWidth:t.space.none, flexShrink:1 },
  detail: { marginTop:t.space.xxs }, smallGap:{ marginTop:t.space.xs }, gap:{ marginTop:t.space.sm },
  footerGap:{ marginTop:t.space.xl }, well:{ backgroundColor:t.role.surface.well, borderRadius:t.radius.sm, borderCurve:'continuous', padding:t.space.md, marginTop:t.space.sm },
  paper:{ backgroundColor:t.role.surface.page },
} satisfies Record<string,ViewStyle>;
