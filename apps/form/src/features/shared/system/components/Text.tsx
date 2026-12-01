// Text in a system type role. The role picks family, size, line height and tracking for the current text size;
// `maxFontSizeMultiplier` follows the role's cap (the wordmark and tab labels never grow, display roles stop at
// 1.5x, the rest at the 32 pt ceiling). Tone picks a colour role.
import { Text, type TextProps } from 'react-native';
import { useFormTheme } from '../theme';
import type { SystemColorRole, SystemTypeRole } from '../tokens';

export type TextTone = Extract<SystemColorRole, 'ink' | 'inkSoft' | 'secondary' | 'action' | 'onAction' | 'error' | 'warning' | 'success' | 'disabledText'>;

/** `role` here is the type role; the ARIA `role` prop of Text is not accepted (use `accessibilityRole`). */
export type SystemTextProps = Omit<TextProps, 'role'> & {
  role?: SystemTypeRole;
  tone?: TextTone;
};

export function SystemText({ role = 'body', tone = 'ink', style, ...rest }: SystemTextProps) {
  const theme = useFormTheme();
  return <Text maxFontSizeMultiplier={theme.maxMultiplier(role)} {...rest} style={[theme.type[role], { color: theme.color[tone] }, style]} />;
}
