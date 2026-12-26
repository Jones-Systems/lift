// The stem across the top of a workout: a flower for every exercise, and after each one an even mark for every set.
// The exercise you are on opens up, so its marks are big enough to read and press.
import { useEffect, useMemo, useRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import Reanimated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useDemo, useRoom } from '../t3t4-core/app';
import { doneSetsOf, exerciseOf, plural, sessionWorkout, type Session, type Workout } from '../t3t4-core/model';
import { Bloom, flowerOf } from './flowers';
import { pebblePath, Press, Txt } from './kit';
import { c, gouache, motion, size, sp, type } from './tokens';

const HEIGHT = 74;
const MIDDLE = HEIGHT / 2;
const FLOWER = { here: 64, away: 48 } as const;
const MARK = { here: size.touch, away: 18 } as const;
const EDGE = 14;

type Bead = { key: string; kind: 'flower' | 'mark'; item: number; set: number; x: number };
function thread(workout: Workout, here: number): { beads: Bead[]; width: number } {
  const beads: Bead[] = [];
  let x = EDGE;
  workout.items.forEach((row, item) => {
    const open = item === here;
    const flower = open ? FLOWER.here : FLOWER.away;
    beads.push({ key: row.uid, kind: 'flower', item, set: 0, x: x + flower / 2 });
    x += flower + sp[2];
    const mark = open ? MARK.here : MARK.away;
    row.sets.forEach((_, set) => { beads.push({ key: `${row.uid}:${set}`, kind: 'mark', item, set, x: x + mark / 2 }); x += mark; });
    x += sp[6];
  });
  return { beads, width: x + EDGE };
}
/** One long cut of green, a little uneven, running straight through everything. */
const stemPath = (long: number) => `M0 ${MIDDLE - 1.5} C${long * 0.2} ${MIDDLE - 3.5} ${long * 0.45} ${MIDDLE + 0.5} ${long} ${MIDDLE - 2} L${long} ${MIDDLE + 1.5} C${long * 0.6} ${MIDDLE + 4} ${long * 0.3} ${MIDDLE} 0 ${MIDDLE + 2} Z`;

export function Garland({ session }: { session: Session }) {
  const { state, act, reduceMotion } = useDemo();
  const { width } = useRoom();
  const workout = sessionWorkout(state);
  const { beads, width: long } = useMemo(() => thread(workout, session.item), [workout, session.item]);
  const scroller = useRef<ScrollView>(null);
  const placed = useRef(false);
  // The middle of the open stretch: the flower and its marks together.
  const open = beads.filter((bead) => bead.item === session.item);
  const target = Math.max(0, Math.min(long - width, (open[0].x + open[open.length - 1].x) / 2 - width / 2));
  useEffect(() => {
    const frame = requestAnimationFrame(() => { scroller.current?.scrollTo({ x: target, animated: placed.current && !reduceMotion }); placed.current = true; });
    return () => cancelAnimationFrame(frame);
  }, [target, reduceMotion]);
  const room = Math.max(width, long);
  return (
    <ScrollView ref={scroller} horizontal showsHorizontalScrollIndicator={false} style={s.strip} contentContainerStyle={{ width: room }} accessibilityLabel="Your exercises and sets">
      <Svg pointerEvents="none" width={room} height={HEIGHT} style={StyleSheet.absoluteFill}><Path d={stemPath(room)} fill={c.olive} /></Svg>
      {beads.map((bead) => {
        const row = workout.items[bead.item];
        const { name } = exerciseOf(row.exerciseId);
        const flower = flowerOf(row.exerciseId);
        const here = bead.item === session.item;
        if (bead.kind === 'mark') {
          return <Mark key={bead.key} x={bead.x} set={bead.set} here={here} now={here && bead.set === session.set} done={!!session.done[bead.key]} flower={flower} name={name} onPress={() => act({ type: 'goto', item: bead.item, set: bead.set })} />;
        }
        const sets = doneSetsOf(session, row);
        return (
          <Slide key={bead.key} x={bead.x} dim={FLOWER.here}>
            <Press selected={here} tip={3} label={`${name}, ${sets.filter(Boolean).length} of ${plural(sets.length, 'set')} logged`} onPress={() => act({ type: 'goto', item: bead.item, set: Math.max(0, sets.findIndex((done) => !done)) })}>
              <Grow to={here ? 1 : FLOWER.away / FLOWER.here}><Bloom index={flower} sets={sets} size={FLOWER.here} current={here ? session.set : null} outlined /></Grow>
            </Press>
          </Slide>
        );
      })}
    </ScrollView>
  );
}

/** Slides along the stem to `x`. */
function Slide({ x, dim, children }: { x: number; dim: number; children: React.ReactNode }) {
  const { reduceMotion } = useDemo();
  const at = useSharedValue(x);
  useEffect(() => { at.value = reduceMotion ? x : withSpring(x, motion.lay); }, [x, at, reduceMotion]);
  const moved = useAnimatedStyle(() => ({ transform: [{ translateX: at.value - dim / 2 }] }), [dim]);
  return <Reanimated.View style={[s.bead, { top: MIDDLE - dim / 2 }, moved]}>{children}</Reanimated.View>;
}
function Grow({ to, children }: { to: number; children: React.ReactNode }) {
  const { reduceMotion } = useDemo();
  const k = useSharedValue(to);
  useEffect(() => { k.value = reduceMotion ? to : withSpring(to, motion.lay); }, [to, k, reduceMotion]);
  const moved = useAnimatedStyle(() => ({ transform: [{ scale: k.value }] }));
  return <Reanimated.View style={moved}>{children}</Reanimated.View>;
}

const DISC = pebblePath(100, 100, 6, 0.03, 9);
/** One set: painted in once it is logged, plain paper until then. A ring says "you are here", whichever it is. */
function Mark({ x, set, here, now, done, flower, name, onPress }: { x: number; set: number; here: boolean; now: boolean; done: boolean; flower: number; name: string; onPress: () => void }) {
  const { fontScale } = useRoom();
  const paint = gouache[flower];
  // The number grows with a person's text as far as the mark it sits on allows.
  const digit = Math.min(type.strong.fontSize * fontScale, sp[24]);
  if (!here) {
    return <Slide x={x} dim={MARK.away}><Svg pointerEvents="none" aria-hidden width={MARK.away} height={MARK.away} viewBox="-20 -20 140 140"><Path d={DISC} fill={done ? paint.ink : c.paper} stroke={done ? paint.ink : c.edge} strokeWidth={12} /></Svg></Slide>;
  }
  return (
    <Slide x={x} dim={MARK.here}>
      <Press onPress={onPress} selected={now} tip={3} label={`${name}, set ${set + 1}${done ? ', logged' : ''}${now ? ', you are here' : ''}`}>
        <View style={s.mark}>
          <Svg width={MARK.here} height={MARK.here} viewBox="0 0 48 48" style={StyleSheet.absoluteFill}>
            {now ? <Path d={DISC} transform="translate(1.5 1.5) scale(0.45)" fill={c.table} stroke={c.ink} strokeWidth={6} /> : null}
            <Path d={DISC} transform="translate(7 7) scale(0.34)" fill={done ? paint.ink : c.paper} stroke={done ? paint.ink : c.edge} strokeWidth={5} />
          </Svg>
          <Txt role="strong" color={done ? c.onDark : c.ink} style={{ fontSize: digit, lineHeight: digit + sp[6] }}>{set + 1}</Txt>
        </View>
      </Press>
    </Slide>
  );
}

const s = StyleSheet.create({
  strip: { height: HEIGHT, flexGrow: 0, flexShrink: 0 },
  bead: { position: 'absolute', left: 0 },
  mark: { width: MARK.here, height: MARK.here, alignItems: 'center', justifyContent: 'center' },
});
