// Small parts of the workout screen: the number you set while training, and the look switch.
import { StyleSheet, View } from 'react-native';
import { variant, type VariantId } from './model';
import { Roll } from './plan-parts';
import { DISPLAY_CAP, size as Z, space as S } from './tokens';
import { Button, IconButton, T, useUi } from './ui';
import { eachHand } from './workout-logic';
import { K } from './workout-tokens';

/** The unit under a weight, short enough for two numbers beside each other, and as a reader says it. */
export const weightUnit = (id: VariantId): { short: string; full: string } => (eachHand(id) ? { short: 'lb each', full: 'lb in each hand' } : variant(id).tool === 'barbell' ? { short: 'lb, all', full: 'lb with the bar' } : { short: 'lb', full: 'lb' });

/** One number to set while training, with a minus and a plus. Two of these always fit beside each other. */
export function SetNumber({ value, onChange, step, min, max, unit, say = unit, label, testID, tight }: {
  value: number; onChange: (next: number) => void; step: number; min: number; max: number; unit: string; /** The unit as a reader says it. */ say?: string; label: string; testID: string; tight: boolean;
}) {
  const { scale, stacked } = useUi(), change = (by: number) => { const next = Math.min(max, Math.max(min, value + by)); if (next !== value) onChange(next); };
  return (
    <View style={s.number}>
      <IconButton icon="minus" label={`Less: ${label}, now ${value} ${say}`} disabled={value <= min} onPress={() => change(-step)} testID={`${testID}-less`} />
      <View style={[s.cell, { minWidth: (tight ? K.cellShort : K.cell) * (stacked ? Math.min(scale, DISPLAY_CAP) : 1) }]} accessible accessibilityLabel={`${label}: ${value} ${say}`} accessibilityLiveRegion="polite">
        <Roll value={value} text={String(value)} role="figure" center style={s.wide} />
        <T role="small" tone="soft" style={s.center} numberOfLines={1}>{unit}</T>
      </View>
      <IconButton icon="plus" label={`More: ${label}, now ${value} ${say}`} disabled={value >= max} onPress={() => change(step)} testID={`${testID}-more`} />
    </View>
  );
}

/** Easier to see, one tap away on every screen of the workout. */
export function LookSwitch() {
  const { look, setLook } = useUi();
  return <Button kind="plain" label="Aa" say="Easier to see" on={look === 'easier'} testID="why-look-toggle" onPress={() => setLook(look === 'easier' ? 'standard' : 'easier')} />;
}
const s = StyleSheet.create({ number: { flexDirection: 'row', alignItems: 'center', minHeight: Z.target }, cell: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: S.hair }, center: { textAlign: 'center' }, wide: { alignSelf: 'stretch' } });
