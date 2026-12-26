import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { Icon } from '../../features/shared/icons';
import { PaperFigure } from '../../features/shared/illustration';
import { PlannedGrip } from '../athlete/PlannedGrip';
import { laneOf, p } from './kit';
import { moveWords, type PaceMove } from './model';
import { Hop, stride, Tap, useStill } from './motion';
import { usePace } from './app';
import { t } from './today.tokens';

function Bead({ move, index, done, on, now, press }: { move: PaceMove; index: number; done: number; on: boolean; now: boolean; press(): void }) {
  const { profile } = usePace();
  const still = useStill();
  const lane = laneOf(index);
  const big = useSharedValue(on ? 1 : 0);
  useEffect(() => { big.value = still ? Number(on) : withSpring(Number(on), stride); }, [big, on, still]);
  const grow = useAnimatedStyle(() => ({ transform: [{ scale: 1 + big.value * (t.beadOn / t.bead - 1) }] }));
  const finished = done >= move.sets;
  return (
    <Tap role="radio" state={{ checked: on }} feel="selection" onPress={press} testID={`today-move-${move.id}`}
      label={`${move.name}. ${moveWords(move, profile.unit)}${done ? `. ${done} done` : ''}`} style={s.item}>
      <Hop beat={on} height={5}>
        <Animated.View style={[s.bead, { backgroundColor: finished || on ? lane.fill : lane.bed }, grow]}>
          <PlannedGrip move={move}><PaperFigure movement={move.movement} size={t.bead - p.space.sm} decorative /></PlannedGrip>
          {finished && <View style={s.tick}><Icon name="check" size={14} color={p.theme.paper} /></View>}
        </Animated.View>
      </Hop>
      <View style={s.steps} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {move.targets.map((_, i) => (
          <View key={i} style={[s.step, { backgroundColor: i < done ? lane.fill : lane.bed, borderColor: now && i === done ? p.theme.ink : lane.fill }, i < done && s.stepDone]} />
        ))}
      </View>
    </Tap>
  );
}

/** Every exercise as a stop along one lane, with a small step for each set. Tapping a stop shows it on the track. */
export function ExerciseRail({ moves, doneOf, picked, current, pick }: {
  moves: readonly PaceMove[]; doneOf(id: string): number; picked: number; current: number; pick(index: number): void;
}) {
  const [width, setWidth] = useState(0);
  const each = width / moves.length;
  const y = t.beadOn / 2;
  const rise = 7;
  const line = moves.length > 1 && width
    ? moves.slice(1).reduce((d, _, i) => {
      const from = each * (i + 0.5); const to = each * (i + 1.5);
      const up = i % 2 ? rise : -rise;
      return `${d} C${from + each * 0.35} ${y + up * 3} ${to - each * 0.35} ${y - up * 3} ${to} ${y}`;
    }, `M${each / 2} ${y}`) : '';
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Exercises" style={s.rail} onLayout={event => setWidth(event.nativeEvent.layout.width)}>
      {!!line && (
        <Svg width={width} height={t.beadOn} style={StyleSheet.absoluteFill} pointerEvents="none">
          <Path d={line} fill="none" stroke={p.theme.line} strokeWidth={8} strokeLinecap="round" />
          <Path d={line} fill="none" stroke={p.theme.paper} strokeWidth={1.5} strokeDasharray="6 8" strokeLinecap="round" />
        </Svg>
      )}
      {moves.map((move, i) => (
        <Bead key={move.id + i} move={move} index={i} done={doneOf(move.id)} on={i === picked} now={i === current} press={() => pick(i)} />
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  rail: { flexDirection: 'row', minHeight: t.rail },
  item: { flex: 1, alignItems: 'center', gap: p.space.s },
  bead: { width: t.bead, height: t.bead, borderRadius: t.bead, marginTop: (t.beadOn - t.bead) / 2, alignItems: 'center', justifyContent: 'center' },
  tick: { position: 'absolute', right: -p.space.xxs, bottom: -p.space.xxs, width: p.space.l, height: p.space.l, borderRadius: p.space.l, backgroundColor: p.theme.ink, alignItems: 'center', justifyContent: 'center' },
  steps: { flexDirection: 'row', gap: p.space.xs },
  step: { width: t.step, height: t.step, borderRadius: t.step, borderWidth: p.size.ring - 0.5 },
  stepDone: { width: t.step * 1.6 },
});
