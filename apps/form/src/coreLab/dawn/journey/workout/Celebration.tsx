import { useEffect } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useReduceMotion } from '../../../../features/shared/motionProvider';
import type { Session } from '../../../contract';
import { useStudioFontScale } from '../../../typeScale';
import { lift } from '../motion';
import { Txt, useGround, useLarge } from '../ui';
import type { Span } from './best';
import { skippedOf } from './change';
import { d, w } from './tokens';

/** How long after the page opens the first set stands up, and how long each next one waits. */
const first = 380, apart = 95;

/**
 * The workout as its sets: one bar for each, as tall as its reps, grown one after another in the order they were done,
 * with the reps above it. The person's best sets of the day are lit.
 */
export function SetBars({ session, earlier, best, height }: { session: Session; /** The same workout last time, for the quiet bars beside. */ earlier?: Session; best?: Span; height: number }) {
  const { entries, plan } = session;
  const { width } = useWindowDimensions();
  const big = useLarge();
  // A long name keeps its words whole under a narrow group of bars.
  const scale = useStudioFontScale(), name = big && { fontSize: d.type.credit.fontSize * Math.min(1.35, scale) / scale };
  const large = big || width < w.narrow;
  const most = Math.max(1, ...entries.map(entry => entry.reps), ...(earlier?.entries.map(entry => entry.reps) ?? []));
  let order = -1;
  return (
    <View style={[s.row, large && s.rowLarge]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {plan.moves.map(move => {
        const sets = entries.filter(entry => entry.moveId === move.id);
        const past = earlier?.entries.filter(entry => entry.moveId === move.id) ?? [];
        const open = Math.max(0, move.sets + skippedOf(plan, move.id) - sets.length);
        if (!sets.length && !open) return null;
        return (
          <View key={move.id} style={[s.group, { flexGrow: large ? 1 : sets.length + open }]}>
            <View style={s.bars}>
              {sets.map((entry, i) => {
                order += 1;
                return <Bar key={i} reps={entry.reps} past={past[i] && Math.max(w.finish.barLeast, height * past[i].reps / most)} height={Math.max(w.finish.barLeast, height * entry.reps / most)} room={height} order={order} lit={!best || (order >= best[0] && order <= best[1])} />;
              })}
              {Array.from({ length: open }, (_, i) => <Bar key={`open-${i}`} height={w.finish.barLeast / 2} room={height} order={0} />)}
            </View>
            <Txt role={big ? 'credit' : 'small'} tone="muted" center lines={2} style={name}>{move.name}</Txt>
          </View>
        );
      })}
    </View>
  );
}

function Bar({ reps, past, height, room, order, lit }: { /** How high last time’s bar stands. */ past?: number; /** Without reps it is a set left for another day. */ reps?: number; height: number; room: number; order: number; lit?: boolean }) {
  const ground = useGround();
  const reduced = useReduceMotion();
  const up = useSharedValue(reduced || reps === undefined ? 1 : 0);
  useEffect(() => {
    if (reduced || reps === undefined) { up.value = 1; return; }
    up.value = withDelay(first + order * apart, withTiming(1, { duration: 620, easing: lift }));
    return () => cancelAnimation(up);
  }, [order, reduced, reps, up]);
  const grown = useAnimatedStyle(() => ({ height: Math.max(3, height * up.value) }));
  // The number stands on top of its bar, so it starts on the ground line and rides up with it.
  const ridden = useAnimatedStyle(() => ({ opacity: Math.min(1, up.value * 3) }));
  return (
    <View style={[s.slot, s.paired]}>
      {!!past && <View style={[s.bar, s.past, { height: past, backgroundColor: ground.ring }]} />}
      <View style={[s.slot, { height: room + w.finish.number }]}>
      {reps !== undefined && <Animated.View style={ridden}><Txt role="small" center figures>{reps}</Txt></Animated.View>}
      <Animated.View style={[s.bar, { backgroundColor: reps === undefined ? ground.track : lit ? ground.mark : ground.calm }, grown]} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', gap: d.gap.lg },
  rowLarge: { gap: d.gap.xs },
  group: { flexShrink: 1, flexBasis: 0, gap: d.gap.xs },
  bars: { flexDirection: 'row', justifyContent: 'center', gap: d.gap.xs },
  slot: { flexGrow: 1, flexShrink: 1, flexBasis: 0, maxWidth: w.finish.bar * 2, justifyContent: 'flex-end' },
  paired: { flexDirection: 'row', alignItems: 'flex-end', gap: d.gap.hair, justifyContent: 'center' },
  past: { width: w.finish.past },
  bar: { borderRadius: d.gap.xs },
});
