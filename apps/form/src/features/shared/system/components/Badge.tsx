// A badge: a small status label that is never colour alone. Every tone pairs its colour with an icon, or with
// the word itself, so a status can be read without telling the colours apart. Badges are not pressable.
import { View, type ViewStyle } from 'react-native';
import { Icon, type IconName } from '../../icons';
import { useFormTheme } from '../theme';
import { chrome } from '../tokens';
import { SystemText, type TextTone } from './Text';

export type BadgeTone = 'neutral' | 'info' | 'success' | 'warning' | 'error';

export type BadgeProps = {
  label: string;
  tone?: BadgeTone;
  /** A glyph before the label. A tone with no icon relies on the word. */
  icon?: IconName;
  testID?: string;
};

export function Badge({ label, tone = 'neutral', icon, testID }: BadgeProps) {
  const { color, density, radius } = useFormTheme();
  const palette: Record<BadgeTone, { fill: string; ink: TextTone; glyph: string }> = {
    neutral: { fill: chrome.badgeNeutral, ink: 'secondary', glyph: color.secondary },
    info: { fill: color.selection, ink: 'ink', glyph: color.ink },
    success: { fill: color.successSurface, ink: 'success', glyph: color.success },
    warning: { fill: color.warningSurface, ink: 'warning', glyph: color.warning },
    error: { fill: color.errorSurface, ink: 'error', glyph: color.error },
  };
  const look = palette[tone];
  const style: ViewStyle = {
    alignSelf: 'flex-start',
    minHeight: density.badgeHeight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 2,
    paddingLeft: icon ? 8 : 10,
    paddingRight: 10,
    borderRadius: radius.capsule,
    backgroundColor: look.fill,
  };
  return (
    <View testID={testID} accessible accessibilityLabel={label} style={style}>
      {icon ? <Icon name={icon} size={density.icon - 6} color={look.glyph} /> : null}
      <SystemText role="caption" tone={look.ink}>{label}</SystemText>
    </View>
  );
}
