// One exercise as a small sunrise with its words beside it. While it is still being logged, only the sunrise shows and every
// ray carries its reps. Shared, the same sunrise moves over and the words take their place.
import { useEffect, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import type { Theme } from '../../contract';
import { useStudioFontScale } from '../../typeScale';
import { Words } from './lettering';
import { setCount, type SharedWorkout } from './model';
import { workoutArt as art } from './workout.tokens';
import { walk, WorkoutFan, type FanRay } from './WorkoutFan';
import { WorkoutLane } from './WorkoutLane';
import { WorkoutSteps } from './WorkoutMarks';

const plural = (count: number, one: string) => `${count} ${one}${count === 1 ? '' : 's'}`;
export function workoutLine(workout: SharedWorkout) {
  return [workout.minutes ? `${workout.minutes} min` : '', workout.kind === 'workout' ? plural(workout.moves.length, 'exercise') : '',
    plural(setCount(workout), 'set')].filter(Boolean).join(' · ');
}

/** The words come in from the side at the sun's own pace, so the two change places without ever crossing. */
function Beside({ play, style, children }: { play: boolean; style: StyleProp<ViewStyle>; children: ReactNode }) {
  const reduced = useReduceMotion();
  const { width } = useWindowDimensions();
  const away = useSharedValue(play && !reduced ? 1 : 0);
  useEffect(() => {
    away.value = reduced ? 0 : withSpring(0, walk);
    return () => cancelAnimation(away);
  }, [away, reduced]);
  const come = useAnimatedStyle(() => ({ transform: [{ translateX: away.value * width * (1 - art.card.singleWidth) }] }));
  return <Animated.View style={[style, come]}>{children}</Animated.View>;
}

export function WorkoutSingle({ theme, workout, rays, height = art.card.singleSky, arriving, beat, reps, numbers, bare = false }: {
  theme: Theme; workout: SharedWorkout; rays: readonly FanRay[]; height?: number; arriving: boolean; beat?: number | string; reps: number;
  /** Given while logging: the style of each ray's own reps. */
  numbers?: TextStyle;
  /** Still a draft for the person alone, so there is nothing to read yet. */
  bare?: boolean;
}) {
  const move = workout.moves[0];
  const large = useStudioFontScale() > 1.3;
  // Large text needs the whole width, so there the picture stays on top.
  const aside = !large && !bare;
  return (
    <View style={{ minHeight: height }}>
      <WorkoutFan rays={rays} height={height} movement={move.movement} arriving={arriving} beat={beat} reps={reps} numbers={numbers} fill={!large} beside={aside} />
      {!bare && (
        <Beside play={!!numbers && aside} style={[styles.words, aside && styles.aside]}>
          <Words theme={theme} role="title" style={styles.title}>{workout.title}</Words>
          {!!workout.minutes && <Words theme={theme} role="note" color={theme.muted}>{workoutLine(workout)}</Words>}
          <WorkoutLane color={aside ? art.color.skyMiddle : theme.card} style={styles.lane}>
            <WorkoutSteps theme={theme} workout={workout} move={move} open />
          </WorkoutLane>
        </Beside>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  words: { paddingHorizontal: art.card.pad, paddingTop: art.card.top, paddingBottom: art.card.pad },
  aside: { marginLeft: `${art.card.singleWidth * 100}%`, paddingLeft: 0 },
  lane: { marginTop: art.card.gap },
  title: { fontSize: art.card.title, lineHeight: art.card.titleLead },
});
