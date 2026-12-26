// Every word in Big view. Its size starts at the role's floor and grows with the iPhone's text size up to the role's cap,
// so the biggest setting makes words bigger without pushing one off the edge.
import { Text, type StyleProp, type TextStyle } from 'react-native';
import { useTextScale } from '../../variants/a/theme';
import { ez, ezType, ROOMY_SCALE, type EzColor, type EzRole } from './easytokens';

export const sizeFor = (role: EzRole, scale: number) => Math.min(ezType[role].cap, Math.max(ezType[role].floor, ezType[role].base * scale));

export function useEasyScale() {
  const { fontScale } = useTextScale();
  return { scale: fontScale, roomy: fontScale >= ROOMY_SCALE, size: (role: EzRole) => sizeFor(role, fontScale) };
}

export type SayProps = {
  role?: EzRole; tone?: EzColor; children: string; style?: StyleProp<TextStyle>; header?: boolean; testID?: string; live?: boolean; label?: string; center?: boolean;
  /** One line that shrinks before it wraps: only for numbers. */
  fit?: number;
};
/** A word is never drawn below its role's floor, never cut short with dots, and wraps instead. */
export function Say({ role = 'body', tone = 'ink', children, style, header, testID, live, label, center, fit }: SayProps) {
  const { size } = useEasyScale();
  const { family, leading, track } = ezType[role];
  const points = Math.min(size(role), fit ?? Number.POSITIVE_INFINITY);
  return (
    <Text testID={testID} allowFontScaling={false} accessibilityRole={header ? 'header' : undefined} accessibilityLiveRegion={live ? 'polite' : undefined} accessibilityLabel={label}
      style={[{ fontFamily: family, fontSize: points, lineHeight: Math.round(points * leading), letterSpacing: track, color: ez[tone] }, center && CENTER, role === 'giant' || role === 'number' || role === 'value' ? PLAIN_FIGURES : null, style]}>
      {children}
    </Text>
  );
}
const CENTER: TextStyle = { textAlign: 'center' };
const PLAIN_FIGURES: TextStyle = { fontVariant: ['lining-nums'] };
