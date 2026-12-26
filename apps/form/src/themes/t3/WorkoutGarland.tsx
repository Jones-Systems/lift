// The garland across the top of a workout: one flower per exercise, one leaf per set between them, threaded on a vine.
// The exercise you are on opens up so its leaves are big enough to press; everything else slides along like beads.
import { useEffect, useMemo, useRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import Reanimated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useDemo, useRoom } from '../t3t4-core/app';
import { doneSetsOf, exerciseOf, plural, sessionWorkout, type Session, type Workout } from '../t3t4-core/model';
import { Bloom, flowerOf } from './flowers';
import { Press, Txt } from './kit';
import { c, gouache, motion, size, sp } from './tokens';

const HEIGHT = 74;
const FLOWER = { here: 66, away: 50 } as const;
const LEAF = { here: size.touch, away: 15 } as const;
const EDGE = 14;
const MIDDLE = HEIGHT / 2;
const waveAt = (x: number) => { 'worklet'; return MIDDLE + Math.sin(x / 34) * 5; };

type Bead = { key: string; kind: 'flower' | 'leaf'; item: number; set: number; x: number; dim: number };
function thread(workout: Workout, here: number): { beads: Bead[]; width: number } {
  const beads: Bead[] = [];
  let x = EDGE;
  workout.items.forEach((row, item) => {
    const open = item === here;
    const flower = open ? FLOWER.here : FLOWER.away;
    beads.push({ key: row.uid, kind: 'flower', item, set: 0, x: x + flower / 2, dim: flower });
    x += flower + (open ? 0 : 3);
    const leaf = open ? LEAF.here : LEAF.away;
    row.sets.forEach((_, set) => { beads.push({ key: `${row.uid}:${set}`, kind: 'leaf', item, set, x: x + leaf / 2, dim: leaf }); x += leaf; });
    x += open ? 2 : 5;
  });
  return { beads, width: x + EDGE };
}

export function Garland({ session }: { session: Session }) {
  const { state, act, reduceMotion } = useDemo();
  const { width } = useRoom();
  const workout = sessionWorkout(state);
  const { beads, width: long } = useMemo(() => thread(workout, session.item), [workout, session.item]);
  const scroller = useRef<ScrollView>(null);
  const placed = useRef(false);
  // The middle of the open stretch: the flower and its leaves together.
  const open = beads.filter((bead) => bead.item === session.item);
  const target = Math.max(0, Math.min(long - width, (open[0].x + open[open.length - 1].x) / 2 - width / 2));
  useEffect(() => {
    const frame = requestAnimationFrame(() => { scroller.current?.scrollTo({ x: target, animated: placed.current && !reduceMotion }); placed.current = true; });
    return () => cancelAnimationFrame(frame);
  }, [target, reduceMotion]);
  const vine = useMemo(() => {
    let d = `M0 ${waveAt(0)}`;
    for (let x = 12; x <= 2400; x += 12) d += ` L${x} ${Math.round(waveAt(x) * 10) / 10}`;
    return d;
  }, []);
  return (
    <ScrollView ref={scroller} horizontal showsHorizontalScrollIndicator={false} style={s.strip} contentContainerStyle={{ width: Math.max(width, long) }} accessibilityLabel="Your exercises and sets">
      <Svg pointerEvents="none" width={Math.max(width, long)} height={HEIGHT} style={StyleSheet.absoluteFill}><Path d={vine} stroke={c.olive} strokeWidth={3} strokeLinecap="round" fill="none" /></Svg>
      {beads.filter((bead) => bead.kind === 'leaf').map((bead) => (
        <LeafBead key={bead.key} bead={bead} here={bead.item === session.item} current={bead.item === session.item && bead.set === session.set}
          done={!!session.done[bead.key]} flower={flowerOf(workout.items[bead.item].exerciseId)} name={exerciseOf(workout.items[bead.item].exerciseId).name} onPress={() => act({ type: 'goto', item: bead.item, set: bead.set })} />
      ))}
      {beads.filter((bead) => bead.kind === 'flower').map((bead) => {
        const row = workout.items[bead.item];
        const sets = doneSetsOf(session, row);
        const first = sets.findIndex((done) => !done);
        const here = bead.item === session.item;
        return (
          <Slide key={bead.key} x={bead.x} dim={FLOWER.here}>
            <Press selected={here} tip={6} label={`${exerciseOf(row.exerciseId).name}, ${sets.filter(Boolean).length} of ${plural(sets.length, 'set')} logged`} onPress={() => act({ type: 'goto', item: bead.item, set: Math.max(0, first) })}>
              <Grow to={bead.dim / FLOWER.here}><Bloom index={flowerOf(row.exerciseId)} sets={sets} size={FLOWER.here} current={here ? session.set : null} /></Grow>
            </Press>
          </Slide>
        );
      })}
    </ScrollView>
  );
}

/** Slides along the vine to `x`, riding its curve. */
function Slide({ x, dim, children }: { x: number; dim: number; children: React.ReactNode }) {
  const { reduceMotion } = useDemo();
  const at = useSharedValue(x);
  useEffect(() => { at.value = reduceMotion ? x : withSpring(x, motion.lay); }, [x, at, reduceMotion]);
  const moved = useAnimatedStyle(() => ({ transform: [{ translateX: at.value - dim / 2 }, { translateY: waveAt(at.value) - dim / 2 }] }), [dim]);
  return <Reanimated.View style={[s.bead, moved]}>{children}</Reanimated.View>;
}
function Grow({ to, children }: { to: number; children: React.ReactNode }) {
  const { reduceMotion } = useDemo();
  const k = useSharedValue(to);
  useEffect(() => { k.value = reduceMotion ? to : withSpring(to, motion.lay); }, [to, k, reduceMotion]);
  const moved = useAnimatedStyle(() => ({ transform: [{ scale: k.value }] }));
  return <Reanimated.View style={moved}>{children}</Reanimated.View>;
}

const LEAF_SHAPE = 'M20 38 C6 30 3 15 14 3 C20 1 26 3 29 8 C37 20 33 33 20 38 Z';
function LeafBead({ bead, here, current, done, flower, name, onPress }: { bead: Bead; here: boolean; current: boolean; done: boolean; flower: number; name: string; onPress: () => void }) {
  const { reduceMotion } = useDemo();
  const paint = gouache[flower];
  const pop = useSharedValue(1);
  const was = useRef(done);
  useEffect(() => {
    if (was.current === done) return;
    was.current = done;
    if (!reduceMotion) pop.value = withSequence(withTiming(1.35, { duration: 90 }), withSpring(1, motion.snip));
  }, [done, pop, reduceMotion]);
  const lean = bead.set % 2 ? 1 : -1;
  const popped = useAnimatedStyle(() => ({ transform: [{ rotate: `${here ? lean * 9 : 90 + lean * 48}deg` }, { scale: pop.value }] }), [here, lean]);
  const dim = here ? 38 : 20;
  const art = (
    <Reanimated.View style={popped}>
      <Svg width={dim} height={dim} viewBox="0 0 40 40" style={s.spill}>
        <Path d={LEAF_SHAPE} fill={done ? paint.petal : current ? c.paper : here ? paint.pale : c.mint} stroke={current ? paint.ink : done ? paint.petal : c.olive} strokeWidth={current ? 4 : 1.6} strokeLinejoin="round" />
      </Svg>
    </Reanimated.View>
  );
  return (
    <Slide x={bead.x} dim={here ? LEAF.here : dim}>
      {here ? (
        <Press onPress={onPress} selected={current} tip={6} label={`${name}, set ${bead.set + 1}${done ? ', logged' : current ? ', now' : ''}`}>
          <View style={s.leafHere}>{art}<View pointerEvents="none" style={s.number}><Txt role="tab" color={done && paint.petal !== c.butter ? c.onDark : c.ink}>{bead.set + 1}</Txt></View></View>
        </Press>
      ) : <View pointerEvents="none" aria-hidden>{art}</View>}
    </Slide>
  );
}

const s = StyleSheet.create({
  strip: { height: HEIGHT, flexGrow: 0, flexShrink: 0 },
  bead: { position: 'absolute', left: 0, top: 0 },
  leafHere: { width: LEAF.here, height: LEAF.here + sp[10], marginVertical: -sp[4] - 1, alignItems: 'center', justifyContent: 'center' },
  number: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  spill: { overflow: 'visible' },
});
