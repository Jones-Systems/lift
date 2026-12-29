// Text and buttons for this flow. Text follows the system size, or the size a gallery address asks for.
import { createContext, useContext, type ReactNode } from 'react';
import { Pressable, Text, View, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import { useTextScale } from '../../../variants/a/theme';
import type { Action, State } from './model';
import { C, S, s, TYPE, type Role } from './tokens';

export type Flow = { state: State; act: (action: Action) => void; reduceMotion: boolean; insets: { top: number; bottom: number }; size: { width: number; height: number } };
export const FlowContext = createContext<Flow | null>(null);
export function useFlow(): Flow {
  const flow = useContext(FlowContext); if (!flow) throw new Error('This belongs inside the flow'); return flow;
}
export const useBigText = (): boolean => useTextScale().fontScale > S.big;

export function T({ role = 'body', color = C.ink, style, children, ...rest }: Omit<TextProps, 'role'> & { role?: Role; color?: string; style?: StyleProp<TextStyle> }) {
  const { fontScale } = useTextScale(), { style: type, cap } = TYPE[role], grow = Math.min(fontScale, cap);
  return <Text allowFontScaling={false} {...rest} style={[type, { color, fontSize: type.fontSize * grow, lineHeight: type.lineHeight * grow }, style]}>{children}</Text>;
}

export type Tone = 'main' | 'quiet' | 'bright' | 'plain' | 'raised';
const WORDS: Record<Tone, string> = { main: C.onDark, quiet: C.ink, bright: C.ink, plain: C.ink, raised: C.onDark };
export function Button({ label, tone = 'quiet', onPress, style, testID, hint }: { label: string; tone?: Tone; onPress: () => void; style?: StyleProp<ViewStyle>; testID?: string; hint?: string }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint} onPress={onPress} style={({ pressed }) => [s.button, s[tone], pressed && s.held, style]}>
      <T role="strong" color={WORDS[tone]} style={s.center}>{label}</T>
    </Pressable>
  );
}

/** Words that act, with room round them for a finger. */
export function TextButton({ label, onPress, color = C.green, testID }: { label: string; onPress: () => void; color?: string; testID?: string }) {
  return <Pressable testID={testID} accessibilityRole="button" onPress={onPress} style={({ pressed }) => [s.textButton, pressed && s.held]}><T role="strong" color={color}>{label}</T></Pressable>;
}

/** The buttons at the foot of the screen. They stay in one place whatever is above them. */
export function Foot({ children }: { children: ReactNode }) {
  const { insets } = useFlow(), big = useBigText();
  return <View style={[s.foot, big && s.footStacked, { paddingBottom: insets.bottom }]}>{children}</View>;
}
