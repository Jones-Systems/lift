// A chip: a filter or a removable choice. It is drawn 32 pt tall (44 at Large) and its touch area is the full
// hit minimum (44 pt, 56 at Large). Selected adds a check, a heavier label and a 2 pt action ring, so the state
// never rests on colour alone. A chip is a class A press: colour only, never scale.
import type { ReactNode } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import { Icon } from '../../icons';
import { PressSurface } from '../press';
import { useFormTheme } from '../theme';
import { pressedTint, stroke } from '../tokens';
import { SystemText } from './Text';

export type ChipProps = {
  label: string;
  selected?: boolean;
  /** Draws an × and speaks "Remove <label>": pressing the chip removes the choice. */
  removable?: boolean;
  disabled?: boolean;
  onPress?: () => void;
  testID?: string;
};

export function Chip({ label, selected = false, removable = false, disabled = false, onPress, testID }: ChipProps) {
  const { color, density, radius, increaseContrast } = useFormTheme();
  const ring = selected ? stroke.selected : increaseContrast ? stroke.selected : stroke.control;
  const fill = disabled ? color.disabledSurface : selected ? color.selection : color.surface;
  const style: ViewStyle = {
    minHeight: density.chipHeight,
    paddingHorizontal: density.stackGap + 2,
    paddingLeft: selected ? density.stackGap - 2 : density.stackGap + 2,
    borderRadius: radius.capsule,
    flexDirection: 'row',
    alignItems: 'center',
    gap: density.targetGap - 2,
    backgroundColor: fill,
    borderWidth: disabled ? 0 : ring,
    borderColor: selected ? color.action : increaseContrast ? color.ink : color.controlBorder,
  };
  const ink = disabled ? 'disabledText' : 'ink';
  return (
    <PressSurface
      kind="row"
      hit={density.hitMin}
      outerStyle={styles.outer}
      tint={pressedTint(fill)}
      radius={radius.capsule}
      style={style}
      disabled={disabled}
      haptic="selection"
      onPress={onPress}
      accessibilityRole={removable ? 'button' : 'checkbox'}
      accessibilityLabel={removable ? `Remove ${label}` : label}
      accessibilityState={removable ? undefined : { checked: selected }}
      testID={testID}
    >
      {selected && !removable ? <Icon name="check" size={density.icon - 6} color={color.ink} /> : null}
      <SystemText role={selected ? 'bodyStrong' : 'meta'} tone={ink}>{label}</SystemText>
      {removable ? <Icon name="x" size={density.icon - 6} color={disabled ? color.disabledText : color.ink} /> : null}
    </PressSurface>
  );
}

/** Chips that wrap onto further lines, with the target gap between them. */
export function ChipRow({ children }: { children: ReactNode }) {
  const { density } = useFormTheme();
  return <View style={[styles.row, { gap: density.targetGap }]}>{children}</View>;
}

const styles = StyleSheet.create({
  outer: { alignSelf: 'flex-start' },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
});
