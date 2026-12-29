// Text that follows the chosen text size, a button and a plain text action.
import type { ReactNode } from 'react';
import { Pressable, Text, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import { useTextScale } from '../../../variants/a/theme';
import { c, s, type, type TypeName } from './tokens';

export function useScaled(name: TypeName): TextStyle {
  const { fontScale } = useTextScale(), { size, line, face, cap } = type[name], by = Math.min(fontScale, cap);
  return { fontFamily: face, fontSize: size * by, lineHeight: line * by };
}
export function T({ as = 'body', tone = 'ink', style, ...rest }: TextProps & { as?: TypeName; tone?: 'ink' | 'soft' | 'green' | 'white' }) {
  const scaled = useScaled(as);
  return <Text allowFontScaling={false} {...rest} style={[scaled, { color: c[tone] }, style]} />;
}

type Press = { label: string; spoken?: string; onPress: () => void; testID?: string; style?: StyleProp<ViewStyle> };
export function Button({ label, spoken, onPress, testID, style, quiet = false }: Press & { quiet?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={spoken ?? label} onPress={onPress} testID={testID}
      style={({ pressed }) => [s.button, quiet && s.buttonQuiet, pressed && (quiet ? s.buttonQuietDown : s.buttonDown), style]}>
      <T as="button" tone={quiet ? 'green' : 'white'} style={s.center}>{label}</T>
    </Pressable>
  );
}
export function Action({ label, spoken, onPress, testID, style, children }: Press & { children?: ReactNode }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={spoken ?? label} onPress={onPress} testID={testID} style={({ pressed }) => [s.text, pressed && s.pressed, style]}>
      {children ?? <T as="strong" tone="green">{label}</T>}
    </Pressable>
  );
}
