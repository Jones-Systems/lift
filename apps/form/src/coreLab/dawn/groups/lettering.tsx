// Every word on the group screens is set in one of these styles, and this is the only file here that names a typeface.
// The faces come from the theme (Open Mat's lettering by default), so another edition's lettering changes all of them
// together. Sizes are starting points: words wrap and their containers grow.
import type { ReactNode } from 'react';
import { StyleSheet, Text, type StyleProp, type TextProps, type TextStyle } from 'react-native';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import type { Theme } from '../../contract';

export type Voice = 'headline' | 'title' | 'body' | 'strong' | 'note' | 'noteStrong' | 'number';
const headings: readonly Voice[] = ['headline', 'title'];

const sizes = StyleSheet.create({
  headline: { fontSize: v3.typeSize.pt36, lineHeight: v3.leading.pt40, letterSpacing: v3.tracking.tight125 },
  title: { fontSize: v3.typeSize.pt24, lineHeight: v3.leading.pt29, letterSpacing: v3.tracking.tight55 },
  body: { fontSize: v3.typeSize.pt17, lineHeight: v3.leading.pt23 },
  strong: { fontSize: v3.typeSize.pt18, lineHeight: v3.leading.pt24 },
  note: { fontSize: v3.typeSize.pt15, lineHeight: v3.leading.pt20 },
  noteStrong: { fontSize: v3.typeSize.pt15, lineHeight: v3.leading.pt20 },
  number: { fontSize: v3.typeSize.pt24, lineHeight: v3.leading.pt29, fontVariant: ['tabular-nums'] },
});

/** The style alone, for text fields, moving numbers and words inside a sentence. */
export function voice(theme: Theme, role: Voice): TextStyle {
  const face = role === 'headline' || role === 'title' || role === 'number' ? theme.display
    : role === 'strong' || role === 'noteStrong' ? theme.bold : theme.body;
  return { ...sizes[role], fontFamily: face, color: theme.ink };
}

export function Words({ theme, role = 'body', color, style, children, ...rest }: Omit<TextProps, 'role' | 'style'> & {
  theme: Theme; role?: Voice; color?: string; style?: StyleProp<TextStyle>; children: ReactNode;
}) {
  return (
    <Text accessibilityRole={headings.includes(role) ? 'header' : undefined} {...rest}
      style={[voice(theme, role), color !== undefined && { color }, style]}>{children}</Text>
  );
}
