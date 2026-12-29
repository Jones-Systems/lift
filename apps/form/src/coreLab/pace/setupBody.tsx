import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import type { Profile } from '../contract';
import { p, useLarge } from './kit';
import { run, settle, useStill } from './motion';
import { u } from './setup.tokens';
import { Answers, type Setup } from './setupParts';
import { Standing, type Side } from './standing';

type Avoid = Profile['avoid'];
export const avoidNames: Record<Avoid, string> = {
  none: 'Nothing right now', knees: 'Knees', back: 'Back', shoulders: 'Shoulders', pause: 'Pause training for now',
};
export const avoidOptions = (['none', 'knees', 'back', 'shoulders', 'pause'] as const).map(value => ({ value, title: avoidNames[value] }));

/** Which way the person stands for each answer, and where the marks go, as shares of the picture. */
const places: Partial<Record<Avoid, { side: Side; at: readonly (readonly [number, number])[] }>> = {
  knees: { side: 'quarter', at: [[0.19, 0.728], [0.425, 0.708]] },
  shoulders: { side: 'quarter', at: [[0.185, 0.235], [0.475, 0.23]] },
  back: { side: 'back', at: [[0.635, 0.42]] },
};

function Mark({ x, y, size }: { x: number; y: number; size: number }) {
  const still = useStill();
  const near = useSharedValue(still ? 1 : 0);
  useEffect(() => { near.value = still ? 1 : withSpring(1, settle); }, [near, still]);
  const close = useAnimatedStyle(() => ({ opacity: Math.min(1, near.value * 1.4), transform: [{ scale: 1.7 - 0.7 * near.value }] }));
  return (
    <Animated.View style={[s.mark, { left: x - size / 2, top: y - size / 2, width: size, height: size, borderRadius: size }, close]}>
      <View style={s.dot} />
    </Animated.View>
  );
}

/** The person, turned to the side that shows the chosen place, with a fine ring around it. */
function Person({ avoid, height }: { avoid: Avoid; height: number }) {
  const still = useStill();
  const place = places[avoid];
  const back = place?.side === 'back';
  const turned = useSharedValue(back ? 1 : 0);
  useEffect(() => { turned.value = withTiming(back ? 1 : 0, run(still ? 0 : 320)); }, [back, still, turned]);
  const behind = useAnimatedStyle(() => ({ opacity: turned.value }));
  const front = useAnimatedStyle(() => ({ opacity: 1 - turned.value }));
  return (
    <View style={{ width: height / 2, height }} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={[StyleSheet.absoluteFill, front]}><Standing height={height} /></Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, behind]}><Standing side="back" height={height} /></Animated.View>
      {place?.at.map(([x, y], i) => <Mark key={`${avoid}-${i}`} x={x * height / 2} y={y * height} size={u.body.ring} />)}
    </View>
  );
}

/** Places to go easy on, beside a person who shows where they are. */
export function BodyAnswers({ profile, update }: Setup) {
  const large = useLarge();
  const [room, setRoom] = useState({ width: 0, height: 0 });
  const height = Math.min(u.body.most, room.height, room.width * (room.width < u.body.thin ? u.body.narrow : u.body.share) * 2);
  return (
    <View style={s.row} onLayout={({ nativeEvent: { layout } }) => setRoom({ width: layout.width, height: layout.height })}>
      <View style={s.answers}>
        <Answers label="Work around" id="avoid" value={profile.avoid} choose={avoid => update({ avoid })} options={avoidOptions} />
      </View>
      {!large && height > u.body.least && <Person avoid={profile.avoid} height={height} />}
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexGrow: 1, flexDirection: 'row', alignItems: 'flex-start', gap: p.space.s },
  answers: { flex: 1 },
  mark: { position: 'absolute', borderWidth: u.body.line, borderColor: p.theme.accent, alignItems: 'center', justifyContent: 'center' },
  dot: { width: u.body.dot, height: u.body.dot, borderRadius: u.body.dot, backgroundColor: p.theme.accent },
});
