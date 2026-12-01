// A list row: optional leading icon or ordinal, a label with an optional second line, a value, and a chevron or
// a trailing control. At Large the value stacks under the label instead of sitting beside it. Basic rows are
// 52 pt tall (64 at Large) and Advanced rows 44 pt (56), so Advanced fits more on a screen. A pressable row is a
// class A press: it changes colour only, never scale.
//
// A row is either pressable (`onPress`) or a control row (a switch in `trailing`, no `onPress`). A pressable row is
// one button for assistive tech, so anything inside it is decoration: its trailing element is drawn but inert and
// hidden from VoiceOver, and a switch put there would look live and do nothing. Put a control in a row without
// `onPress`.
import type { ReactElement } from 'react';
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
  /**
   * `chevron` draws a chevron, `none` nothing, and an element is shown as is. Defaults to a chevron on pressable rows.
   * A control (a switch) belongs in a row without `onPress`; in a pressable row an element is decoration (a badge).
   * Plain strings are not accepted: give the text to `value`.
   */
  trailing?: 'chevron' | 'none' | ReactElement;
  /** Makes the row one button. Do not combine it with a control in `trailing`. */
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
  // A caller that slips past the types with a string or a number gets text, never a bare child of a view (a crash on native).
  const element = trail === 'chevron' || trail === 'none' ? null : typeof trail === 'object'
    ? trail
    : <SystemText role="meta" tone="secondary">{String(trail)}</SystemText>;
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
      {trail === 'chevron' ? <Icon name="chevron-right" size={density.icon - 4} color={color.secondary} /> : null}
      {element && onPress ? (
        <View
          testID={testID ? `${testID}-trailing` : undefined}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          pointerEvents="none"
        >
          {element}
        </View>
      ) : element}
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
      <View testID={testID} accessible={element ? undefined : true} accessibilityLabel={element ? undefined : spoken} style={style}>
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
