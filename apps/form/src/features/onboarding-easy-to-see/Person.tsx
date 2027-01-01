// The app's one person, shown in the very movement the words beside it are about. Each movement has two pictures, its
// start and its end; `play` changes between them slowly, and holding still shows the end.
import { useEffect, useState } from 'react';
import { Image, StyleSheet, View, type ImageSourcePropType } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Say, useLook } from './look';
import type { PoseId } from './model';
import { credit as CREDIT, person as P } from './tokens';

/* eslint-disable @typescript-eslint/no-require-imports */
const STILLS: Readonly<Record<PoseId, readonly [start: ImageSourcePropType, end: ImageSourcePropType]>> = {
  'bent-over-row': [require('./assets/person/bent-over-row-start.webp'), require('./assets/person/bent-over-row.webp')],
  'bicep-curl': [require('./assets/person/bicep-curl-start.webp'), require('./assets/person/bicep-curl.webp')],
  'bird-dog': [require('./assets/person/bird-dog-start.webp'), require('./assets/person/bird-dog.webp')],
  'bodyweight-squat': [require('./assets/person/bodyweight-squat-start.webp'), require('./assets/person/bodyweight-squat.webp')],
  'calf-raise': [require('./assets/person/calf-raise-start.webp'), require('./assets/person/calf-raise.webp')],
  'dead-bug': [require('./assets/person/dead-bug-start.webp'), require('./assets/person/dead-bug.webp')],
  'dumbbell-hinge': [require('./assets/person/dumbbell-hinge-start.webp'), require('./assets/person/dumbbell-hinge.webp')],
  'floor-press': [require('./assets/person/floor-press-start.webp'), require('./assets/person/floor-press.webp')],
  'glute-bridge': [require('./assets/person/glute-bridge-start.webp'), require('./assets/person/glute-bridge.webp')],
  'goblet-squat': [require('./assets/person/goblet-squat-start.webp'), require('./assets/person/goblet-squat.webp')],
  'hip-hinge': [require('./assets/person/hip-hinge-start.webp'), require('./assets/person/hip-hinge.webp')],
  'incline-push-up': [require('./assets/person/incline-push-up-start.webp'), require('./assets/person/incline-push-up.webp')],
  'overhead-press': [require('./assets/person/overhead-press-start.webp'), require('./assets/person/overhead-press.webp')],
  'reverse-lunge': [require('./assets/person/reverse-lunge-start.webp'), require('./assets/person/reverse-lunge.webp')],
  'side-leg-lift': [require('./assets/person/side-leg-lift-start.webp'), require('./assets/person/side-leg-lift.webp')],
  'single-leg-calf-raise': [require('./assets/person/single-leg-calf-raise-start.webp'), require('./assets/person/single-leg-calf-raise.webp')],
  'sit-to-stand': [require('./assets/person/sit-to-stand-start.webp'), require('./assets/person/sit-to-stand.webp')],
  'split-squat': [require('./assets/person/split-squat-start.webp'), require('./assets/person/split-squat.webp')],
  'standing-march': [require('./assets/person/standing-march-start.webp'), require('./assets/person/standing-march.webp')],
  'step-up': [require('./assets/person/step-up-start.webp'), require('./assets/person/step-up.webp')],
  'suitcase-carry': [require('./assets/person/suitcase-carry-start.webp'), require('./assets/person/suitcase-carry.webp')],
  'supported-row': [require('./assets/person/supported-row-start.webp'), require('./assets/person/supported-row.webp')],
  'wall-push-up': [require('./assets/person/wall-push-up-start.webp'), require('./assets/person/wall-push-up.webp')],
};

export function Person({ pose, size, play, start, label }: { pose: PoseId; size: number; /** Moves between the two pictures. */ play?: boolean; /** Shows the start of the movement. */ start?: boolean; /** Said by a screen reader; without it the picture is decoration for the words beside it. */ label?: string }) {
  const { still } = useLook();
  const moving = !!play && !still;
  const [end, setEnd] = useState(!start);
  useEffect(() => {
    setEnd(!start);
    if (!moving) return undefined;
    const timer = setInterval(() => setEnd((was) => !was), P.swapMs);
    return () => clearInterval(timer);
  }, [moving, pose, start]);
  const shown = useSharedValue(end ? 1 : 0);
  useEffect(() => { shown.value = still ? (end ? 1 : 0) : withTiming(end ? 1 : 0, { duration: P.fadeMs }); }, [end, shown, still]);
  const ending = useAnimatedStyle(() => ({ opacity: shown.value }));
  const starting = useAnimatedStyle(() => ({ opacity: 1 - shown.value }));
  const box = { width: size, height: size };
  return (
    <View style={box} pointerEvents="none" accessible={!!label} accessibilityRole={label ? 'image' : undefined} accessibilityLabel={label} accessibilityElementsHidden={!label} importantForAccessibility={label ? 'yes' : 'no-hide-descendants'}>
      <Reanimated.View style={[s.over, starting]}><Image source={STILLS[pose][0]} style={box} resizeMode="contain" /></Reanimated.View>
      <Reanimated.View style={[s.over, ending]}><Image source={STILLS[pose][1]} style={box} resizeMode="contain" /></Reanimated.View>
    </View>
  );
}

/** The credit the body's licence asks for. Every page that shows the person ends with it. */
export function Credit() {
  return <Say role="small" soft style={s.credit}>3D body: Human Base Meshes, Blender Studio, CC0 1.0. Muscle map: BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International, adapted.</Say>;
}

const s = StyleSheet.create({ over: { position: 'absolute', top: 0, left: 0 }, credit: { fontSize: CREDIT.size, lineHeight: CREDIT.line } });
