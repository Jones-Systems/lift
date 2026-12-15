// Matching paired actions ("View workout" + "This week"): one filled and one outlined button with identical
// height, width, type size, icon size and border weight, so neither looks like an afterthought. They sit side by
// side when both labels fit and stack (primary first) at large text or in narrow containers. At large text both
// drop their icons together, so the enlarged labels keep the full width and stay centred.
import { useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import type { IconName } from '../icons';
import { ControlButton, useControls } from './skin';
import { controlLayout as L } from './tokens';

export type PairedAction = { label: string; onPress?: () => void; icon?: IconName; testID?: string; accessibilityHint?: string };

/** Below this width (points) the pair stacks even at standard text size. */
const STACK_BELOW = L.paired.stackBelow;

export function PairedActions({ primary, secondary, style, testID = 'paired-actions' }: {
  primary: PairedAction;
  secondary: PairedAction;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const { large } = useControls();
  const [width, setWidth] = useState<number | null>(null);
  const stacked = large || (width !== null && width < STACK_BELOW);
  const icons = !large;
  return (
    <View testID={testID} onLayout={(event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width)}
      style={[stacked ? s.column : s.row, style]}>
      <ControlButton label={primary.label} icon={icons ? primary.icon : undefined} onPress={primary.onPress} testID={primary.testID}
        accessibilityHint={primary.accessibilityHint} fill={!stacked} />
      <ControlButton kind="secondary" label={secondary.label} icon={icons ? secondary.icon : undefined} onPress={secondary.onPress} testID={secondary.testID}
        accessibilityHint={secondary.accessibilityHint} fill={!stacked} />
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', gap: L.paired.gap, alignItems: 'stretch' },
  column: { flexDirection: 'column', gap: L.paired.gap, alignItems: 'stretch' },
});
