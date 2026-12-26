import React, { useEffect, useRef } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import { useReduceMotion } from '../../features/shared/motionProvider';
import { dayText } from '../dates';
import { count } from '../progress/records';
import { Squeeze, useSeen } from './motion';
import { chart, p } from './progress.tokens';
import { Field } from './ProgressParts';
import { useStage } from './stage';
import type { Act } from './stats';
import { s, spring } from './tokens';
import { Action, T } from './ui';

function Mark({ snack, index, seen }: { snack: boolean; index: number; seen: boolean }) {
  const quiet = useReduceMotion();
  const at = useSharedValue(quiet ? 1 : 0);
  useEffect(() => {
    if (quiet) at.value = 1;
    else if (seen) at.value = withDelay(index * 14, withSpring(1, spring.snap));
  }, [at, index, quiet, seen]);
  const stroke = useAnimatedStyle(() => ({ transform: [{ skewX: '-20deg' }, { scaleY: at.value }, { translateY: (1 - at.value) * 12 }] }));
  return <Animated.View style={[snack ? p.tallySnack : p.tallyMark, stroke]} />;
}

/** One mark for everything done, like a tally on a wall. It opens History. */
export function ProgressPast({ acts }: { acts: Act[] }) {
  const stage = useStage();
  const ref = useRef<View>(null);
  const seen = useSeen(ref);
  const workouts = acts.filter(act => !act.snack).length, snacks = acts.length - workouts;
  const since = acts[0] && dayText(acts[0].day, { month: 'long', day: 'numeric' });
  const said = count(workouts, 'workout') + (snacks ? ` and ${count(snacks, 'exercise snack')}` : '');
  return <View style={s.top24}>
    <Field tint="sun" style={p.past}>
      <Squeeze accessibilityRole="button" accessibilityLabel={`${said} since ${since}. See your history`} onPress={() => stage.history()}>
        <T kind="title">{count(workouts, 'workout')} and counting</T>
        <T kind="body">{`One mark for each since ${since}.${snacks ? ' Little marks are exercise snacks.' : ''}`}</T>
        <View ref={ref} style={p.tally} aria-hidden>
          {acts.slice(-chart.tally).map((act, i) => <Mark key={i} index={i} snack={act.snack} seen={seen} />)}
        </View>
      </Squeeze>
      <Action icon="history" label="See your history" onPress={() => stage.history()} />
    </Field>
  </View>;
}
