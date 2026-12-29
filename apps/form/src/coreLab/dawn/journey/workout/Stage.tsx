import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Icon } from '../../../../features/shared/icons';
import { useAppActive } from '../../../../features/training/useAppActive';
import type { Move } from '../../../contract';
import { Turnable } from '../Turnable';
import { Tap } from '../motion';
import { Txt, useGround } from '../ui';
import { d } from './tokens';

/** Repeats shown before the person stands still. Watching can go on for as long as it is asked for. */
const rounds = 4;

/** Shows an exercise a few times, then rests until `again` asks for more. */
export function useDemo(move: Move, enabled: boolean) {
  const active = useAppActive();
  const [over, end] = useState(false);
  useEffect(() => end(false), [move.id]);
  return { playing: enabled && active && !over, over, done: () => end(true), again: () => end(false) };
}
export type Demo = ReturnType<typeof useDemo>;

/**
 * The person doing the exercise, on the open color. `children` stand down the left side. Everyone faces right, so the
 * buttons keep to the corners that heads and feet do not reach.
 */
export function Stage({ move, kg, demo, children, style }: {
  move: Move; kg: number; demo: Demo; children?: ReactNode; style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={style}>
      <Turnable move={move} kg={kg} playing={demo.playing} rounds={rounds} onDone={demo.done} label={`${move.name} demonstration`} corner={s.turn} testID="workout-figure" />
      {children}
    </View>
  );
}

/** A quiet button that stands on the open color beside the person. */
export function Aside({ label, text = label, icon, hint, onPress }: { label: string; text?: string; icon: 'play' | 'message-circle'; hint?: string; onPress(): void }) {
  const ground = useGround();
  return (
    <Tap accessibilityLabel={label} accessibilityHint={hint} onPress={onPress} style={[s.aside, { backgroundColor: ground.soft }]}>
      <Icon name={icon} size={d.icon.inline} color={ground.onSoft} />
      <Txt role="strong" color={ground.onSoft}>{text}</Txt>
    </Tap>
  );
}

const s = StyleSheet.create({
  turn: { right: d.gap.lg, top: d.gap.sm, bottom: undefined },
  aside: { minHeight: d.touch, paddingHorizontal: d.gap.lg, borderRadius: d.round.full, flexDirection: 'row', alignItems: 'center', gap: d.gap.sm },
});
