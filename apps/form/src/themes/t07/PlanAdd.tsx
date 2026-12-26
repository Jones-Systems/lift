// Everything there is to add to a workout, as coloured balls grouped by what they work.
import { StyleSheet, View } from 'react-native';
import Reanimated, { Easing, ReduceMotion, runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { EXERCISE_IDS, EXERCISES, type Area, type ExerciseId } from '../core/library';
import type { PlannedWorkout } from '../core/model';
import { useThemeText, type FormApp } from '../core/useFormApp';
import { Bounce, MoveBall, Sheet, Squash, Txt, useCalm } from './kit';
import { c, layer, sp } from './tokens';

const LEAVE_MS = 190;
const AREAS: readonly { id: Area; label: string }[] = [
  { id: 'legs', label: 'Legs and hips' }, { id: 'push', label: 'Pushing' }, { id: 'pull', label: 'Pulling' }, { id: 'core', label: 'Your middle' },
];

export function AddSheet({ app, workout, onClose }: { app: FormApp; workout: PlannedWorkout; onClose: () => void }) {
  const { large } = useThemeText();
  const inIt = new Set(workout.items.map((item) => item.exerciseId));
  const calm = useCalm();
  const away = useSharedValue(0);
  const drop = useAnimatedStyle(() => ({ opacity: 1 - away.value, transform: [{ translateY: away.value * sp[360] }] }));
  const add = (id: ExerciseId) => {
    app.act({ type: 'plan-add', workoutId: workout.id, exerciseId: id });
    if (calm) onClose();
    else away.value = withTiming(1, { duration: LEAVE_MS, easing: Easing.in(Easing.quad), reduceMotion: ReduceMotion.Never }, () => { runOnJS(onClose)(); });
  };
  let order = 0;
  return (
    <Reanimated.View style={[s.over, drop]}><Sheet title="Add a movement" onClose={onClose}>
      {AREAS.map((area) => (
        <View key={area.id} style={s.area}>
          <Txt role="lead" header>{area.label}</Txt>
          <View style={s.balls}>
            {EXERCISE_IDS.filter((id) => EXERCISES[id].area === area.id).map((id) => (
              <Bounce key={id} order={order++} style={large ? s.cellLarge : s.cell}>
                <Squash give={0.14} label={`Add ${EXERCISES[id].name}${inIt.has(id) ? ', already in this workout' : ''}`} style={s.choice}
                  onPress={() => add(id)}>
                  <MoveBall id={id} size={sp[80]} />
                  <Txt role="strong" align="center">{EXERCISES[id].name}</Txt>
                  {inIt.has(id) ? <Txt role="small" color={c.soft} align="center">Already in</Txt> : null}
                </Squash>
              </Bounce>
            ))}
          </View>
        </View>
      ))}
    </Sheet></Reanimated.View>
  );
}

const s = StyleSheet.create({
  over: { ...StyleSheet.absoluteFill, zIndex: layer.sheet },
  area: { gap: sp[10], paddingBottom: sp[10] },
  balls: { flexDirection: 'row', flexWrap: 'wrap', columnGap: sp[8], rowGap: sp[16] },
  cell: { width: sp[104] },
  cellLarge: { width: sp[150] },
  choice: { alignItems: 'center', gap: sp[6] },
});
