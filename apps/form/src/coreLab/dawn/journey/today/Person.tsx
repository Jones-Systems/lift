import { useRef } from 'react';
import { StyleSheet, View, type GestureResponderEvent, type StyleProp, type ViewStyle } from 'react-native';
import { useAppActive } from '../../../../features/training/useAppActive';
import type { Move } from '../../../contract';
import { Tap, useOnScreen } from '../motion';
import { Turnable } from '../Turnable';
import { d } from '../ui';

/** The live person on the open color. A tap opens how the exercise goes, a sideways drag turns the person. */
export function Person({ move, open, paused, style }: { move: Move; open(): void; /** Something else is on top. */ paused?: boolean; style?: StyleProp<ViewStyle> }) {
  const active = useAppActive();
  const [ref, seen] = useOnScreen();
  const from = useRef(0);
  const at = (event: GestureResponderEvent) => event.nativeEvent.pageX ?? 0;
  return (
    <View ref={ref} collapsable={false} style={style}>
      <Tap accessibilityLabel={`${move.name}, how it goes`} depth={1} testID="dawn-person" style={s.fill}
        onPressIn={event => { from.current = at(event); }} onPress={event => { if (Math.abs(at(event) - from.current) < d.gap.md) open(); }}>
        <Turnable move={move} playing={active && seen && !paused} label={`${move.name} demonstration`} hint={false} style={s.fill} />
      </Tap>
    </View>
  );
}

const s = StyleSheet.create({ fill: { flex: 1 } });
