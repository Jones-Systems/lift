import React, { useEffect, useRef, type RefObject } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, G, Path } from 'react-native-svg';
import type { Session } from '../port';
import { Sailboat } from './Bay';
import { Copy, useHarbor } from './controls';
import { course, paint, s } from './course.tokens';
import { size, s as page } from './tokens';

type Stop = { x: number; done: boolean; here: boolean };
type Leg = Stop & { sets: Stop[]; key: string };

/** Places every exercise and every set along the water. Sets give way first when there is little room. */
export function chart(session: Session, index: number, width: number) {
  const { moves } = session.routine;
  const total = moves.reduce((sum, move) => sum + move.sets, 0);
  const room = width - moves.length * course.roomBuoy - course.roomEnd;
  const all = room / total >= course.tight;
  const shown = (i: number) => all || i === index ? moves[i].sets : 0;
  const steps = moves.reduce((sum, _, i) => sum + shown(i), 0);
  const step = room / Math.max(1, steps);
  let x = 0;
  let boat = course.buoy;
  const legs = moves.map((move, i): Leg => {
    const logged = session.sets.filter(set => set.key === move.key).length;
    const here = i === index;
    const buoy = x + course.buoy + 2;
    x += course.roomBuoy;
    const sets = Array.from({ length: shown(i) }, (_, n): Stop => {
      const stop = { x: x + step / 2, done: n < logged, here: here && n === logged };
      x += step;
      return stop;
    });
    if (here) boat = sets.length ? sets[Math.min(logged, sets.length - 1)].x : buoy;
    return { x: buoy, key: move.key, done: logged >= move.sets, here, sets };
  });
  return { legs, boat, end: width - course.end - 1 };
}
const water = (from: number, to: number) => {
  let path = `M${from} ${course.water}`;
  for (let x = from, up = true; x < to; x += course.crest, up = !up) {
    const next = Math.min(to, x + course.crest);
    path += `Q${(x + next) / 2} ${course.water + (up ? -course.wave : course.wave)} ${next} ${course.water}`;
  }
  return path;
};

/**
 * The way through a workout: a buoy for each exercise, a small mark for each set between them,
 * and the boat at the set you are on. `place` remembers the boat between screens, so it sails on.
 */
export function Course({ session, index, place, onPress }: {
  session: Session; index: number; place: RefObject<number | null>; onPress(): void;
}) {
  const { contentWidth, quiet } = useHarbor();
  const width = contentWidth - size.gutter * 2;
  const { legs, boat, end } = chart(session, index, width);
  const { moves } = session.routine;
  const total = moves.reduce((sum, move) => sum + move.sets, 0);
  const done = session.sets.length >= total;
  const target = done ? end - course.boat : boat;
  const at = useSharedValue(quiet ? target : place.current ?? target);
  const first = useRef(true);
  useEffect(() => {
    place.current = target;
    at.value = quiet || first.current && at.value === target ? target
      : withTiming(target, { duration: course.sail, easing: Easing.bezier(0.45, 0.05, 0.25, 1) });
    first.current = false;
  }, [at, place, quiet, target]);
  const sailing = useAnimatedStyle(() => ({ transform: [{ translateX: at.value - course.boat / 2 }] }));
  return <Pressable testID="workout-course" onPress={onPress} accessibilityRole="button"
    accessibilityLabel={'Movement ' + (index + 1) + ' of ' + moves.length}
    accessibilityValue={{ text: session.sets.length + ' of ' + total + ' sets logged' }}
    accessibilityHint="View sets" style={({ pressed }) => [s.course, pressed && page.press]}>
    <Svg width={width} height={course.height}>
      <Path d={water(0, end)} stroke={paint.ahead} strokeWidth={course.line} fill="none" />
      <Path d={water(0, target)} stroke={paint.done} strokeWidth={course.line} fill="none" strokeLinecap="round" />
      <Circle cx={end} cy={course.water} r={course.end} fill={paint.sun} />
      {legs.map(leg => <G key={leg.key}>
        {leg.here && !leg.done && <Circle cx={leg.x} cy={course.water} r={course.buoy + course.passed} fill={paint.ring} />}
        <Circle cx={leg.x} cy={course.water} r={course.buoy} strokeWidth={course.edge}
          fill={leg.done ? paint.done : leg.here ? paint.here : paint.buoy}
          stroke={leg.done ? paint.done : leg.here ? paint.hereEdge : paint.edge} />
        {leg.done && <Path d={paint.check} transform={`translate(${leg.x} ${course.water})`} stroke={paint.buoy}
          strokeWidth={course.line} fill="none" strokeLinecap="round" strokeLinejoin="round" />}
        {leg.sets.map((set, n) => <Circle key={n} cx={set.x} cy={course.water} r={set.done ? course.passed : course.dot}
          fill={set.done ? paint.done : paint.buoy} stroke={set.done ? paint.done : paint.edge} strokeWidth={course.edge} />)}
      </G>)}
    </Svg>
    {legs.map((leg, i) => !leg.done && <View key={leg.key} pointerEvents="none"
      style={[s.number, { left: leg.x - course.buoy, top: course.water - 9 }]}>
      <Copy face="day" style={page.center} maxFontSizeMultiplier={1}>{i + 1}</Copy>
    </View>)}
    <Animated.View pointerEvents="none" style={[s.boat, sailing]}><Sailboat width={course.boat} still={quiet} sail={paint.here} jib={paint.jib} /></Animated.View>
  </Pressable>;
}
