// The two things every part of the journal needs: whether to move, and text that respects the reader's size.
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { Pressable, Text, type LayoutChangeEvent, type PressableProps, type StyleProp, type TextProps, type ViewStyle } from 'react-native';
import { ariaState } from '../core/aria';
import { useThemeText } from '../core/useFormApp';
import { c, size, type, type TypeRole, type TypeSpec } from './tokens';

const Motion = createContext({ reduceMotion: false });
export function MotionProvider({ reduceMotion, children }: { reduceMotion: boolean; children: ReactNode }) {
  return <Motion.Provider value={reduceMotion ? CALM : LIVELY}>{children}</Motion.Provider>;
}
const CALM = { reduceMotion: true };
const LIVELY = { reduceMotion: false };
export const useMotion = () => useContext(Motion);

export type TxtProps = Omit<TextProps, 'role'> & {
  role?: TypeRole;
  color?: string;
  align?: 'left' | 'center' | 'right';
  children?: ReactNode;
};
/** All text goes through here. `heading` marks a real heading for a screen reader. */
export function Txt({ role = 'body', color = c.ink, align, style, heading, ...rest }: TxtProps & { heading?: boolean }) {
  const { scale } = useThemeText();
  const spec: TypeSpec = type[role];
  const grow = spec.cap ? Math.min(scale, spec.cap) : scale;
  return (
    <Text maxFontSizeMultiplier={spec.cap ?? 0} accessibilityRole={heading ? 'header' : undefined} {...rest}
      style={[{ fontFamily: spec.fontFamily, fontSize: spec.fontSize * grow, lineHeight: spec.lineHeight * grow, letterSpacing: spec.letterSpacing, color, textAlign: align }, style]} />
  );
}

/** How much bigger a drawing beside text should be at the current text size, up to `cap`. */
export function useGrow(cap = 1.4): number {
  const { scale } = useThemeText();
  return Math.min(cap, scale);
}

export type TapProps = Omit<PressableProps, 'style'> & { style?: StyleProp<ViewStyle> };
/** A plain touch area of at least 48 by 48 that dips a little while pressed. */
export function Tap({ style, accessibilityRole = 'button', ...rest }: TapProps) {
  return (
    <Pressable accessibilityRole={accessibilityRole} {...ariaState(accessibilityRole, rest.accessibilityState)} {...rest}
      style={({ pressed }) => [{ minHeight: size.target, minWidth: size.target, transform: [{ scale: pressed ? 0.97 : 1 }] }, style]} />
  );
}

export type Box = { w: number; h: number };
/** The measured size of a view, so its paper or ink can be drawn to fit. Zero until the first layout. */
export function useBox(): [Box, (event: LayoutChangeEvent) => void] {
  const [box, setBox] = useState<Box>({ w: 0, h: 0 });
  const onLayout = useCallback((event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setBox((old) => (Math.abs(old.w - width) < 0.5 && Math.abs(old.h - height) < 0.5 ? old : { w: width, h: height }));
  }, []);
  return [box, onLayout];
}
