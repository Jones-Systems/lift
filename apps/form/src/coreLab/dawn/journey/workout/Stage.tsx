import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Icon, type IconName } from '../../../../features/shared/icons';
import { useAppActive } from '../../../../features/training/useAppActive';
import type { Move } from '../../../contract';
import { Turnable } from '../Turnable';
import { Tap } from '../motion';
import { Txt, useGround } from '../ui';
import { d } from './tokens';

/** The person keeps showing the exercise for as long as the page is open and nothing covers it. */
export const useDemo = (enabled: boolean) => useAppActive() && enabled;

/** The person doing the exercise, on the open color. Everyone faces right and the Turn button keeps to the corner. */
export function Stage({ move, kg, playing, style }: { move: Move; kg: number; playing: boolean; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={style}>
      <Turnable move={move} kg={kg} playing={playing} label={`${move.name} demonstration`} corner={s.turn} testID="workout-figure" />
    </View>
  );
}

/** A quiet button on the open color. */
export function Aside({ label, icon, hint, onPress }: { label: string; icon: IconName; hint?: string; onPress(): void }): ReactNode {
  const ground = useGround();
  return (
    <Tap accessibilityLabel={label} accessibilityHint={hint} onPress={onPress} style={[s.aside, { backgroundColor: ground.soft }]}>
      <Icon name={icon} size={d.icon.inline} color={ground.onSoft} />
      <Txt role="strong" color={ground.onSoft}>{label}</Txt>
    </Tap>
  );
}

const s = StyleSheet.create({
  turn: { right: d.gap.lg, top: d.gap.sm, bottom: undefined },
  aside: { minHeight: d.touch, paddingHorizontal: d.gap.lg, borderRadius: d.round.full, flexDirection: 'row', alignItems: 'center', gap: d.gap.sm },
});
