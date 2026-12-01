// A list row: optional leading icon or ordinal, a label with an optional second line, a value, and a chevron or
// a trailing control. At Large the value stacks under the label instead of sitting beside it. Basic rows are
// 52 pt tall (64 at Large) and Advanced rows 44 pt (56), so Advanced fits more on a screen. A pressable row is a
// class A press: it changes colour only, never scale.
import type { ReactNode } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import { Icon, type IconName } from '../../icons';
import { PressSurface } from '../press';
import { useFormTheme } from '../theme';
import { stroke } from '../tokens';
import { SystemText } from './Text';

export type ListRowProps = {
  label: string;
  /** A second line under the label. */
  detail?: string;
  /** Shown at the trailing edge, or under the label at Large. */
  value?: string;
  icon?: IconName;
  /** A number or short mark in the display face (an exercise's position, say). */
  ordinal?: string | number;
  /** `chevron` draws a chevron; a node is shown as is (a switch, a badge). Defaults to a chevron on pressable rows. */
  trailing?: 'chevron' | 'none' | ReactNode;
  onPress?: () => void;
  /** Drops the divider under the last row of a group. */
  last?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  testID?: string;
};

export function ListRow({
  label, detail, value, icon, ordinal, trailing, onPress, last = false, accessibilityLabel, accessibilityHint, testID,
}: ListRowProps) {
  const { color, density, large, advanced } = useFormTheme();
  const stacked = large;
  const trail = trailing ?? (onPress ? 'chevron' : 'none');
  const lead = density.hitMin - 8;
  const spoken = accessibilityLabel ?? [label, detail, value].filter(Boolean).join(', ');

  const content = (
    <>
      {icon ? (
        <View style={[styles.badge, { width: lead, height: lead, borderRadius: lead / 2, backgroundColor: color.surfaceTint }]}>
          <Icon name={icon} size={density.icon} color={color.ink} />
        </View>
      ) : null}
      {ordinal !== undefined ? <SystemText role="numeral" style={{ minWidth: density.icon + density.targetGap }}>{String(ordinal)}</SystemText> : null}
      <View style={styles.text}>
        <SystemText role="bodyStrong">{label}</SystemText>
        {detail ? <SystemText role="meta" tone="secondary">{detail}</SystemText> : null}
        {stacked && value ? <SystemText role="meta" tone="secondary">{value}</SystemText> : null}
      </View>
      {!stacked && value ? <SystemText role="meta" tone="secondary" style={styles.value}>{value}</SystemText> : null}
      {trail === 'chevron' ? <Icon name="chevron-right" size={density.icon - 4} color={color.secondary} /> : trail === 'none' ? null : trail}
    </>
  );

  const style: ViewStyle = {
    minHeight: advanced ? density.rowMinAdvanced : density.rowMin,
    paddingVertical: advanced ? density.rowPadYAdvanced : density.rowPadY,
    gap: density.stackGap,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: last ? 0 : stroke.hairline,
    borderBottomColor: color.line,
  };

  if (!onPress) {
    return (
      <View testID={testID} accessible={typeof trail === 'object' ? undefined : true} accessibilityLabel={typeof trail === 'object' ? undefined : spoken} style={style}>
        {content}
      </View>
    );
  }
  return (
    <PressSurface kind="row" tint={color.selection} style={style} onPress={onPress} accessibilityLabel={spoken}
      accessibilityHint={accessibilityHint} testID={testID}>
      {content}
    </PressSurface>
  );
}

const styles = StyleSheet.create({
  badge: { alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, minWidth: 0, gap: 2 },
  value: { textAlign: 'right' },
});
