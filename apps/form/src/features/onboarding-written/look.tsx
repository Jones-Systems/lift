// The reading settings every part shares: palette, lettering and how large it is set.
import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { Platform, StyleSheet, Text, useWindowDimensions, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import { usePreviewTextScale } from '../shared/previewEnvironment';
import { useReduceMotion } from '../shared/motionProvider';
import { chosenFace, CLEAR_GROWTH, COMPACT, compactBelow, PALETTES, type, type FaceSet, type Look, type Palette, type TypeRole } from './tokens';

export type Reading = Readonly<{
  c: Palette; face: FaceSet; look: Look; calm: boolean; /** Large text or a short window: document and answers scroll as one. */ stacked: boolean; large: boolean; /** A small phone at ordinary text size. */ compact: boolean;
  set: (role: TypeRole) => TextStyle;
}>;
const ReadingContext = createContext<Reading | null>(null);
const FACE = chosenFace();

export function ReadingProvider({ look, children }: { look: Look; children: ReactNode }) {
  const preview = usePreviewTextScale(), { width, height, fontScale } = useWindowDimensions(), calm = useReduceMotion();
  const value = useMemo<Reading>(() => {
    const asked = preview ?? 1, large = asked * fontScale > 1.3, grow = look === 'clear' ? CLEAR_GROWTH : 1, compact = !large && (width < compactBelow.width || height < compactBelow.height);
    const set = (role: TypeRole): TextStyle => {
      const t = type[role], k = Math.min(t.cap, asked * grow) * (compact ? COMPACT[role] : 1), fontFamily = role === 'title' || role === 'display' || role === 'heading' || role === 'figure' ? FACE.display : role === 'body' || role === 'note' ? FACE.text : FACE.ui;
      return { fontFamily, fontSize: t.size * k, lineHeight: Math.round(t.line * k), letterSpacing: t.track * k };
    };
    return { c: PALETTES[look], face: FACE, look, calm, large, compact, stacked: large || height < 620, set };
  }, [look, preview, fontScale, width, height, calm]);
  return <ReadingContext.Provider value={value}>{children}</ReadingContext.Provider>;
}
export function useReading(): Reading {
  const value = useContext(ReadingContext);
  if (!value) throw new Error('useReading needs a ReadingProvider');
  return value;
}

/** CSS that only the web build understands. Phones ignore it. */
export const css = (style: Record<string, unknown>): ViewStyle & TextStyle => (Platform.OS === 'web' ? (style as ViewStyle & TextStyle) : {});

export type WordsProps = TextProps & { as?: TypeRole; color?: string; strong?: boolean; answer?: boolean; style?: StyleProp<TextStyle>; header?: boolean };
/** Plain set words. Sentences that change use `Sentence` instead. */
export function Words({ as: role = 'body', color, strong, answer, style, header, ...rest }: WordsProps) {
  const { c, set, face } = useReading(), sans = role === 'ui' || role === 'label' || role === 'small';
  return (
    <Text {...rest} accessibilityRole={header ? 'header' : rest.accessibilityRole} {...(header ? { 'aria-level': role === 'title' || role === 'display' ? 1 : 2 } : {})}
      style={[set(role), s.words, { color: color ?? c.ink }, strong && { fontFamily: sans ? face.uiStrong : face.strong }, answer && { fontFamily: face.answer }, style]} />
  );
}
const s = StyleSheet.create({ words: css({ textWrap: 'pretty', fontKerning: 'normal' }) });
