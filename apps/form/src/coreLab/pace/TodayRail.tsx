import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Icon } from '../../features/shared/icons';
import { usePace } from './app';
import { laneFor, p, Txt, useLarge } from './kit';
import { moveWords, type PaceMove } from './model';
import { run, Tap, useStill } from './motion';
import { MoveThumb } from './Still';
import { t } from './today.tokens';

/** One set: a short line that fills from its start when the set is done. */
function Step({ done, now, color }: { done: boolean; now: boolean; color: string }) {
  const still = useStill();
  const full = useSharedValue(done ? 1 : 0);
  useEffect(() => { full.value = withTiming(done ? 1 : 0, run(still ? 0 : 500)); }, [done, full, still]);
  const fill = useAnimatedStyle(() => ({ width: `${full.value * 100}%` as const }));
  return <View style={[s.step, now && { backgroundColor: p.theme.muted }]}><Animated.View style={[s.fill, { backgroundColor: color }, fill]} /></View>;
}

/** Every exercise side by side, with a short line for each of its sets. Tapping one shows it above. */
export function ExerciseRail({ moves, doneOf, picked, current, pick }: {
  moves: readonly PaceMove[]; doneOf(id: string): number; picked: number; current: number; pick(index: number): void;
}) {
  const { profile } = usePace();
  const many = moves.length > 3;
  const large = useLarge();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Exercises" style={s.rail}>
      {moves.map((move, i) => {
        const done = doneOf(move.id);
        const lane = laneFor(move);
        const on = i === picked;
        return (
          <Tap key={move.id + i} role="radio" state={{ checked: on }} feel="selection" onPress={() => pick(i)} testID={`today-move-${move.id}`}
            label={`${move.name}. ${moveWords(move, profile.unit)}${done ? `. ${done} done` : ''}`} style={[s.item, on && s.on]}>
            <View>
              <MoveThumb movement={move.movement} goblet={move.id === 'goblet' && move.kg > 0} empty={move.kg <= 0} size={many ? t.thumbSmall : t.thumb} />
              {done >= move.sets && <View style={s.tick}><Icon name="check" size={13} color={p.theme.onAction} /></View>}
            </View>
            {!many && !large && <Txt role="small" center lines={1}>{move.name}</Txt>}
            <View style={s.steps} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              {move.targets.map((_, n) => <Step key={n} done={n < done} now={i === current && n === done} color={lane.fill} />)}
            </View>
          </Tap>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  rail: { flexDirection: 'row', gap: p.space.xs, marginHorizontal: -p.space.xs },
  item: { flex: 1, alignItems: 'center', gap: p.space.xs, paddingVertical: p.space.s, borderRadius: p.radius.l },
  on: { backgroundColor: p.theme.card },
  tick: { position: 'absolute', right: -p.space.xs, bottom: 0, width: p.space.l, height: p.space.l, borderRadius: p.space.l, backgroundColor: p.theme.action, alignItems: 'center', justifyContent: 'center' },
  steps: { flexDirection: 'row', gap: p.space.xs, minHeight: t.step },
  step: { width: t.stepWide, height: t.step, borderRadius: t.step, backgroundColor: p.theme.line, overflow: 'hidden' },
  fill: { height: t.step },
});
