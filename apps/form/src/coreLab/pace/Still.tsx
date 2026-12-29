import { useContext, useEffect } from 'react';
import { Image, StyleSheet, View, type ImageSourcePropType } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import type { FigureMovement, FigureRendererProps, IllustrationRenderer } from '../../features/shared/illustration';
import { AthleteGrip } from '../athlete/grip';
import { moveFor, type MoveId } from '../athlete3d/moves';
import type { Person } from '../athlete3d/outfit';
import { pictures, standing, unloaded } from './people';

/** Pictures of the same person who demonstrates each movement in 3D. `far` is the heart of the movement. */
export type Moment = 'start' | 'far';
type Shot = MoveId | 'stand';
export const shotFor = (movement: FigureMovement, goblet = false): Shot => moveFor(movement, goblet) ?? 'stand';
/** Pictures that show the exercise as it is planned: no weights in the hands when none are used. */
const drawn = (shot: Shot, empty: boolean) => (empty && shot in unloaded ? unloaded[shot as keyof typeof unloaded] : pictures[shot]);
const weighted: readonly Shot[] = ['goblet', 'press', 'row', 'hinge', 'curl', 'overhead'];
/** Framed like the turnable figure, so one can stand in for the other. */
export const pictureOf = (shot: Shot, moment: Moment = 'far', empty = false): ImageSourcePropType => drawn(shot, empty)[moment];
/** One of the three people standing easy. */
export const standingOf = (person: Person, moment: Moment = 'start'): ImageSourcePropType => standing[person][moment];

/** A small picture of one exercise, filling its square. */
export function MoveThumb({ movement, goblet = false, empty = false, size }: { movement: FigureMovement; goblet?: boolean; empty?: boolean; size: number }) {
  return <Image source={drawn(shotFor(movement, goblet), empty).small} style={{ width: size, height: size }} resizeMode="contain" accessible={false} accessibilityElementsHidden importantForAccessibility="no" />;
}

/** Shows the two ends of the movement in turn. It is only seen where the turnable figure cannot be drawn. */
function Figure({ movement, size, state, stillPose, paused, testID }: FigureRendererProps) {
  const grip = useContext(AthleteGrip);
  const shot = shotFor(movement, grip === 'goblet');
  const art = drawn(shot, grip === 'empty');
  const held = weighted.includes(shot) && grip !== 'empty' ? 'dumbbell' : shot === 'calf' ? 'rail' : 'person';
  const far = useSharedValue(1);
  const demo = state === 'demo' && !paused && shot !== 'stand';
  useEffect(() => {
    if (!demo) { far.value = 1; return; }
    far.value = 0;
    far.value = withRepeat(withSequence(withDelay(700, withTiming(1, { duration: 500 })), withDelay(900, withTiming(0, { duration: 500 }))), -1);
    return () => cancelAnimation(far);
  }, [demo, far, stillPose]);
  const over = useAnimatedStyle(() => ({ opacity: far.value }));
  const under = useAnimatedStyle(() => ({ opacity: 1 - far.value }));
  const box = { width: size, height: size };
  return (
    <View testID={testID} pointerEvents="none" style={box}>
      {demo && <Animated.View style={[StyleSheet.absoluteFill, under]}><Image source={art.start} style={box} /></Animated.View>}
      <Animated.View style={over}><Image testID={testID && `${testID}-${held}`} source={state === 'celebrate' ? pictures.stand.start : art.far} style={box} /></Animated.View>
    </View>
  );
}

/** Every flat figure inside Pace is one of these pictures. */
export const paceFigures: IllustrationRenderer[] = [{ id: 'pace-person', supports: () => true, Figure }];
