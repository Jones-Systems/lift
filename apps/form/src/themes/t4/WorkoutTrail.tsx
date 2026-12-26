// The trail across the ground: a landmark for every exercise, a footprint for every set, and a pin where you are.
// Logging a set presses its print into the path and sends contour lines out across the ground.
import { useEffect, useMemo, useRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import Reanimated, { Easing, interpolate, useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming, type SharedValue } from 'react-native-reanimated';
import { useDemo, useRoom } from '../t3t4-core/app';
import { smooth, type P } from '../t3t4-core/draw';
import { doneSetsOf, exerciseOf, setKey, type Session, type Workout } from '../t3t4-core/model';
import { breeze, contourPaths, Press, Txt } from './kit';
import { DrawnPath, Footprint, Landmark, LANDMARKS } from './land';
import { c, motion, size, sp } from './tokens';

export type TrailMap = { width: number; height: number; line: P[]; stops: { x: number; prints: number[] }[]; top: number; end: number };
const PACE = 50;
const STOP = 76;
const PIN = 22;
/** Lays the workout out as a walk. `landmark` is how big each place is drawn. */
export function useTrail(workout: Workout, room: number, height: number): TrailMap {
  return useMemo(() => {
    let x = sp[12];
    const stops = workout.items.map((row) => {
      const at = x + STOP / 2;
      const prints = row.sets.map((_, i) => at + STOP / 2 + PACE / 2 + i * PACE - sp[4]);
      x = prints[prints.length - 1] + PACE / 2 + sp[4];
      return { x: at, prints };
    });
    const end = x + sp[40];
    const width = Math.max(room, end + sp[48]);
    const top = height * 0.62;
    const n = Math.ceil((width + 80) / 40);
    return { width, height, stops, top, end, line: Array.from({ length: n + 1 }, (_, i): P => { const px = -40 + i * 40; return [px, trailY(px, top)]; }) };
  }, [workout, room, height]);
}
const trailY = (x: number, top: number) => top + Math.sin(x / 62) * 5;

export function TrailStrip({ session, workout, map, room, scroll }: { session: Session; workout: Workout; map: TrailMap; room: number; scroll: SharedValue<number> }) {
  const { act, reduceMotion } = useDemo();
  const { compact } = useRoom();
  const view = useRef<ScrollView>(null);
  const here = map.stops[session.item]?.prints[session.set] ?? 0;
  const last = session.lastLogged;
  let walked = 0;
  workout.items.forEach((row, i) => row.sets.forEach((_, set) => { if (session.done[setKey(row, set)]) walked = Math.max(walked, map.stops[i].prints[set] + 14); }));
  const amount = walked ? (walked + 40) / (map.width + 80) : 0.012;
  const aim = Math.max(0, Math.min(map.width - room, here - room * 0.5));
  const first = useRef(true);
  useEffect(() => { view.current?.scrollTo({ x: aim, animated: !first.current && !reduceMotion }); if (first.current) scroll.value = aim; first.current = false; }, [aim, reduceMotion, scroll]);
  const pin = useSharedValue(here);
  useEffect(() => { pin.value = reduceMotion ? here : withTiming(here, { duration: motion.rise, easing: breeze }); }, [here, reduceMotion, pin]);
  const placed = useAnimatedStyle(() => ({ transform: [{ translateX: pin.value - PIN / 2 }, { translateY: Math.sin(pin.value / 62) * 5 }] }));
  const ground = useMemo(() => `${smooth(map.line.map(([x, y]): P => [x, y - 24 + Math.sin(x / 37) * 3]), false)} L${map.width + 80} ${map.height + 2} L-40 ${map.height + 2} Z`, [map]);
  const mark = compact ? 46 : 54;
  return (
    <ScrollView ref={view} horizontal showsHorizontalScrollIndicator={false} scrollEventThrottle={16} onScroll={(event) => { scroll.value = event.nativeEvent.contentOffset.x; }}
      style={{ height: map.height, flexGrow: 0 }} contentContainerStyle={{ width: map.width }} accessibilityLabel="Your trail through this workout">
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Svg width={map.width} height={map.height}>
          <Path d={ground} fill={c.pine} />
          <Path d={smooth(map.line, false)} stroke={c.forest} strokeWidth={30} fill="none" />
          <DrawnPath points={map.line} amount={amount} color={c.dayDeep} width={24} />
          <Path d={`M${map.end} ${trailY(map.end, map.top) + 2} L${map.end} ${map.top - 44}`} stroke={c.onForestSoft} strokeWidth={3} strokeLinecap="round" /><Path d={`M${map.end} ${map.top - 44} l22 7 l-22 8 Z`} fill={c.ochre} />
        </Svg>
      </View>
      {workout.items.map((row, i) => {
        const done = doneSetsOf(session, row);
        const stop = map.stops[i];
        const exercise = exerciseOf(row.exerciseId);
        const current = i === session.item;
        const count = done.filter(Boolean).length;
        return (
          <View key={row.uid}>
            <Press onPress={() => act({ type: 'goto', item: i, set: Math.max(0, done.indexOf(false)) })} selected={current} style={[s.stop, { left: stop.x - STOP / 2, width: STOP, height: map.height }]}
              label={`${exercise.name}, at the ${LANDMARKS[i % LANDMARKS.length]}. ${count} of ${row.sets.length} sets done`}>
              <View style={[s.stopIn, { height: map.height, paddingTop: trailY(stop.x, map.top) - mark * 0.82 }]}>
                <View style={[s.ring, current && s.ringOn]}><Landmark index={i} size={mark} done={count === row.sets.length} quiet={!current && !count} /></View>
              </View>
            </Press>
            {row.sets.map((_, set) => (
              <Press key={set} onPress={() => act({ type: 'goto', item: i, set })} selected={current && set === session.set} label={`${exercise.name}, set ${set + 1}${done[set] ? ', done' : ''}`}
                style={[s.print, { left: stop.prints[set] - PACE / 2, width: PACE, height: map.height }]}>
                <View style={[s.printIn, { height: map.height, paddingTop: trailY(stop.prints[set], map.top) - 14 }]}>
                  <Print done={done[set]} pressed={last === setKey(row, set) ? session.beat : 0} left={set % 2 === 0} on={current && set === session.set} />
                </View>
              </Press>
            ))}
          </View>
        );
      })}
      <Reanimated.View pointerEvents="none" style={[s.pin, { top: map.top - 42 }, placed]}><Svg width={PIN} height={PIN * 1.3} viewBox="0 0 26 34"><Path d="M13 33 C7 23 2 18 2 12 A11 11 0 0 1 24 12 C24 18 19 23 13 33 Z" fill={c.clay} /><Path d="M13 7.5 A4.5 4.5 0 1 1 12.9 7.5 Z" fill={c.day} /></Svg></Reanimated.View>
    </ScrollView>
  );
}

/** `pressed` changes when this set has just been logged: the boot comes down once. */
function Print({ done, pressed, left, on }: { done: boolean; pressed: number; left: boolean; on: boolean }) {
  const { reduceMotion } = useDemo();
  const down = useSharedValue(1);
  useEffect(() => { if (pressed && done && !reduceMotion) down.value = withSequence(withTiming(0, { duration: 0 }), withTiming(1, { duration: 240, easing: Easing.in(Easing.quad) })); }, [pressed, done, reduceMotion, down]);
  const step = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - down.value) * -26 }, { scale: 1 + (1 - down.value) * 0.9 }] }));
  return <Reanimated.View style={step}><Footprint size={28} color={done ? c.bark : on ? c.ochre : c.moss} angle={(left ? 78 : 102)} /></Reanimated.View>;
}

/** Contour lines spreading over the ground from (x, y). Give it a new `key` for every logged set. */
export function Ripples({ x, y, scroll }: { x: number; y: number; scroll: SharedValue<number> }) {
  const { reduceMotion } = useDemo();
  const held = useAnimatedStyle(() => ({ transform: [{ translateX: x - scroll.value }, { translateY: y }] }), [x, y]);
  if (reduceMotion) return null;
  return <Reanimated.View pointerEvents="none" style={[s.ripples, held]}>{[0, 1, 2, 3].map((i) => <Ripple key={i} order={i} />)}</Reanimated.View>;
}
const RIPPLE = 440;
function Ripple({ order }: { order: number }) {
  const out = useSharedValue(0);
  const d = useMemo(() => contourPaths(order + 3, RIPPLE / 2, RIPPLE / 2, 1, RIPPLE * 0.33, 1.25)[0], [order]);
  useEffect(() => { out.value = withDelay(150 + order * 190, withTiming(1, { duration: 1700, easing: breeze })); }, [order, out]);
  const spread = useAnimatedStyle(() => ({ opacity: interpolate(out.value, [0, 0.04, 0.45, 1], [0, 0.9, 0.55, 0]), transform: [{ scale: 0.06 + out.value * (1.1 - order * 0.12) }] }), [order]);
  return <Reanimated.View style={[s.ripple, spread]}><Svg width={RIPPLE} height={RIPPLE}><Path d={d} stroke={order % 2 ? c.sun : c.onForestSoft} strokeWidth={3.5} fill="none" /></Svg></Reanimated.View>;
}

/** The kind of place an exercise happens at, in words. */
export const placeOf = (index: number): string => LANDMARKS[index % LANDMARKS.length];
/** A stop in two lines, beside its landmark when there is room for one. */
export function StopLine({ index, title, line, ink = c.onForest, soft = c.onForestSoft }: { index?: number; title: string; line: string; ink?: string; soft?: string }) {
  return <View style={s.line}>{index === undefined ? null : <Landmark index={index} size={48} />}<View style={s.fill}><Txt role="strong" color={ink}>{title}</Txt><Txt role="note" color={soft}>{line}</Txt></View></View>;
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  stop: { position: 'absolute', top: 0 }, stopIn: { alignItems: 'center' }, ring: { borderRadius: size.round, borderWidth: sp[4], borderColor: c.clear }, ringOn: { borderColor: c.ochre },
  print: { position: 'absolute', top: 0 }, printIn: { alignItems: 'center' }, pin: { position: 'absolute', left: 0 },
  ripples: { position: 'absolute', left: 0, top: 0 }, ripple: { position: 'absolute', left: -RIPPLE / 2, top: -RIPPLE / 2 },
  line: { flexDirection: 'row', alignItems: 'center', gap: sp[12] },
});
