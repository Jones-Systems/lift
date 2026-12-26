// The studio's running idea: every exercise is a flower, every set you log gives it petals, and a workout is a bouquet.
import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';
import Reanimated, { useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import { useDemo } from '../t3t4-core/app';
import { smooth } from '../t3t4-core/draw';
import { doneSetsOf, exerciseOf, type PlanItem, type Session } from '../t3t4-core/model';
import { Paper, Txt } from './kit';
import { c, gouache, motion, sp } from './tokens';

/** Petals in a 100 × 100 box, pointing up from the middle. Each exercise position keeps its own cut. */
export const PETALS = [
  'M50 50 C36 42 31 24 41 10 C47 2 57 3 61 11 C69 25 63 42 50 50 Z',
  'M50 50 C44 38 39 22 50 4 C62 21 57 38 50 50 Z',
  'M50 50 C38 45 29 32 33 17 C37 5 47 12 51 13 C56 9 66 6 68 18 C70 33 61 45 50 50 Z',
  'M50 50 C34 40 38 20 54 5 C60 21 62 38 50 50 Z',
  'M50 50 C40 44 34 34 36 22 C38 10 62 8 65 21 C67 34 60 44 50 50 Z',
  'M50 50 C42 36 40 18 46 6 C52 4 58 6 58 14 C62 28 57 41 50 50 Z',
] as const;

/** Every exercise keeps its own flower wherever it appears, chosen so that no planned workout repeats one. */
const FLOWER: Record<string, number> = {
  'goblet-squat': 0, 'floor-press': 1, 'one-arm-row': 2, 'romanian-deadlift': 3, 'calf-raise': 4, 'chair-squat': 0, 'split-squat': 5,
  'glute-bridge': 4, 'push-up': 2, 'wall-push-up': 1, 'overhead-press': 4, 'bicep-curl': 5, 'dead-bug': 3, plank: 3,
};
export const flowerOf = (exerciseId: string): number => FLOWER[exerciseId] ?? 0;

type BloomProps = { index: number; sets: readonly boolean[]; size: number; /** The set being worked on: its petals show a painted edge. */ current?: number | null; faded?: boolean; /** Unpainted petals drawn in their own colour, for a flower that is waiting. */ outlined?: boolean };
/** One flower. Two petals per set: pale paper until the set is logged, then painted and popped open. */
export function Bloom({ index, sets, size, current = null, faded, outlined }: BloomProps) {
  const paint = gouache[index % gouache.length];
  const petals = sets.length * 2;
  const open = sets.every(Boolean) && sets.length > 0;
  return (
    <View pointerEvents="none" style={{ width: size, height: size, opacity: faded ? 0.55 : 1 }}>
      <Svg width={size} height={size} viewBox="0 0 100 100" style={StyleSheet.absoluteFill}>
        {sets.map((_, set) => [set, set + sets.length].map((petal) => (
          <Path key={petal} d={PETALS[index % PETALS.length]} fill={paint.pale} stroke={set === current || outlined ? paint.petal : c.scrap} strokeWidth={set === current ? 3 : outlined ? 2 : 1.2} strokeLinejoin="round" transform={`rotate(${(petal * 360) / petals} 50 50)`} />
        )))}
      </Svg>
      {sets.map((done, set) => <Petals key={set} done={done} index={index} angles={[(set * 360) / petals, ((set + sets.length) * 360) / petals]} size={size} color={paint.petal} />)}
      <Svg width={size} height={size} viewBox="0 0 100 100" style={StyleSheet.absoluteFill}>
        <Circle cx={50} cy={50} r={open ? 13 : 10} fill={paint.heart} />
      </Svg>
    </View>
  );
}
function Petals({ done, index, angles, size, color }: { done: boolean; index: number; angles: readonly number[]; size: number; color: string }) {
  const { reduceMotion } = useDemo();
  const open = useSharedValue(done ? 1 : 0);
  const was = useRef(done);
  useEffect(() => {
    if (was.current === done) return;
    was.current = done;
    open.value = reduceMotion ? (done ? 1 : 0) : withSpring(done ? 1 : 0, motion.snip);
  }, [done, open, reduceMotion]);
  const moved = useAnimatedStyle(() => ({ transform: [{ scale: open.value }, { rotate: `${(1 - open.value) * -70}deg` }] }));
  return (
    <Reanimated.View style={[StyleSheet.absoluteFill, moved]}>
      <Svg width={size} height={size} viewBox="0 0 100 100">
        {angles.map((angle) => <Path key={angle} d={PETALS[index % PETALS.length]} fill={color} transform={`rotate(${angle} 50 50)`} />)}
      </Svg>
    </Reanimated.View>
  );
}

/** Where each stem ends, as shares of the picture, for one to eight flowers. Uneven on purpose, like a real bunch. */
const SPOTS = [[0.5, 0.2, 1], [0.2, 0.32, 0.9], [0.79, 0.3, 0.94], [0.36, 0.52, 0.7], [0.67, 0.54, 0.72], [0.08, 0.56, 0.6], [0.93, 0.55, 0.6], [0.5, 0.42, 0.5]] as const;
/** The one arrangement behind every bunch: the growing one on Today and its small finished picture in History. */
export function arrange(count: number, width: number, height: number) {
  const head = Math.min(width * 0.36, height * 0.44);
  const mouth = { x: width / 2, y: height * 0.74 };
  const stems = SPOTS.slice(0, count).map(([x, y, dim]) => ({ x: x * width, y: y * height, dim: head * dim }));
  return { head, mouth, stems, vase: { w: Math.min(width * 0.3, 96), h: height * 0.3 } };
}
type Arrangement = ReturnType<typeof arrange>;
/** Stems and leaves, for use inside an Svg. */
export function Stems({ of: { head, mouth, stems } }: { of: Arrangement }) {
  return (
    <>
      {stems.map(({ x, y }, i) => (
        <G key={i}>
          <Path d={smooth([[mouth.x + (i - 2) * 3, mouth.y + 10], [mouth.x + (x - mouth.x) * 0.36, mouth.y - (mouth.y - y) * 0.42], [x, y]], false)} stroke={i % 2 ? c.olive : c.leaf} strokeWidth={4} strokeLinecap="round" fill="none" />
          {i < 5 ? <Path d="M0 0 C6 -14 22 -18 34 -12 C26 2 12 8 0 0 Z" fill={i % 2 ? c.leaf : c.olive}
            transform={`translate(${mouth.x + (x - mouth.x) * 0.46} ${mouth.y - (mouth.y - y) * 0.5}) rotate(${x < mouth.x ? 190 : -10}) scale(${head / 110})`} /> : null}
        </G>
      ))}
    </>
  );
}
/** The painted vase, for use inside an Svg. */
export function Vase({ of: { mouth, vase: v }, color }: { of: Arrangement; color: string }) {
  const [l, r, top, foot] = [mouth.x - v.w / 2, mouth.x + v.w / 2, mouth.y - v.h * 0.06, mouth.y + v.h * 0.84];
  return (
    <>
      <Path d={smooth([[l + v.w * 0.16, top], [r - v.w * 0.14, top + 2], [r - v.w * 0.2, top + v.h * 0.2], [r + 2, top + v.h * 0.5], [r - v.w * 0.12, foot], [l + v.w * 0.14, foot + 1], [l - 1, top + v.h * 0.52], [l + v.w * 0.2, top + v.h * 0.2]], true, 0.9)} fill={color} />
      <Path d={`M${l + v.w * 0.12} ${top + v.h * 0.5} q${v.w * 0.19} ${-v.h * 0.12} ${v.w * 0.38} 0 t${v.w * 0.38} 0`} stroke={c.paper} strokeWidth={4} strokeLinecap="round" fill="none" opacity={0.85} />
    </>
  );
}
/** Each workout keeps its own vase, from the plan to its finished picture. */
const VASE: Record<string, string> = { 'Full-body strength': c.blue, 'Push and steady legs': c.terracotta, 'Pull and hips': c.plum, 'Gentle and long': c.leaf };
export const vaseOf = (title: string): string => VASE[title] ?? c.blue;
/** A flower with every set done. A single set leaves it half open, so it never looks like more than it was. */
export const openSets = (count: number): boolean[] => (count > 1 ? Array.from({ length: count }, () => true) : [true, false]);

type BouquetProps = { items: readonly PlanItem[]; session: Session | null; width: number; height: number; /** Shows every set as logged, for a planned or finished workout. */ full?: boolean; currentItem?: number | null; vase?: string;
  /** Hangs a paper name tag under each flower. */ tags?: boolean };
/** A whole workout as a bunch of flowers in a vase. Stems grow in first, then each head lands. */
export function Bouquet({ items, session, width, height, full, currentItem = null, vase = c.blue, tags }: BouquetProps) {
  const bunch = arrange(items.length, width, height);
  const stems = bunch.stems.map((spot, i) => ({ ...spot, row: items[i] }));
  return (
    <View pointerEvents="none" style={{ width, height }}>
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}><Stems of={bunch} /></Svg>
      {stems.map(({ row, x, y, dim }, i) => (
        <Land key={row.uid} order={i} style={{ position: 'absolute', left: x - dim / 2, top: y - dim / 2 }}>
          <Bloom index={flowerOf(row.exerciseId)} size={dim} sets={full ? openSets(row.sets.length) : doneSetsOf(session, row)} current={currentItem === i ? session?.set ?? null : null} outlined={!full} />
        </Land>
      ))}
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}><Vase of={bunch} color={vase} /></Svg>
      {tags ? stems.map(({ row, x, y, dim }, i) => (
        <View key={row.uid} style={{ position: 'absolute', left: x - width / 2 - (i === 1 ? dim * TUCK : 0), top: y + dim * 0.44, width, alignItems: 'center' }}>
          <Paper seed={i + 2} r={12} wander={1} style={tagStyle.tag}><Txt role="tab">{exerciseOf(row.exerciseId).short}</Txt></Paper>
        </View>
      )) : null}
    </View>
  );
}
/** The left tag sits a little further out, clear of the flower below it. */
const TUCK = 0.22;
const tagStyle = StyleSheet.create({ tag: { paddingHorizontal: sp[8], paddingVertical: sp[2] } });
function Land({ order, style, children }: { order: number; style: object; children: React.ReactNode }) {
  const { reduceMotion } = useDemo();
  const down = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => { down.value = reduceMotion ? 1 : withDelay(80 + order * 80, withSpring(1, motion.snip)); }, [down, order, reduceMotion]);
  const moved = useAnimatedStyle(() => ({ transform: [{ scale: 0.4 + down.value * 0.6 }, { rotate: `${(1 - down.value) * -24}deg` }] }));
  return <Reanimated.View style={[style, moved]}>{children}</Reanimated.View>;
}
